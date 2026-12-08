import type { IProject } from "@theatre/core";
import { writeStaticFile } from "@remotion/studio";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useState,
} from "react";
import { getRemotionEnvironment, useDelayRender } from "remotion";
import type { CamPose } from "../camera3d";
import {
  cameraObject,
  getTheatreProject,
  theatreCameraAt,
  theatreProjectId,
  type TheatreCamera,
} from "./theatre-core";

/**
 * Theatre.js camera mode (SPEC §9), bundle side.
 * - Render: @theatre/core only, state from projects/<slug>/theatre/state.json.
 * - Studio (dev): @theatre/studio is loaded and overlays the preview. Select
 *   the "Camera" object of a scene sheet, move it, add keyframes. The toolbar
 *   button "Save camera" writes the state back to theatre/state.json, which
 *   the render reads. Claude may edit that JSON too (one source of truth).
 */

// Bundle-only: projects/<slug>/theatre/state.json.
const ctx = import.meta.webpackContext("../../../../projects", {
  recursive: true,
  regExp: /^\.\/[^/]+\/theatre\/state\.json$/,
});
const STATES: Record<string, unknown> = Object.fromEntries(
  ctx.keys().map((key) => [key.split("/")[1], ctx(key)]),
);

type Studio = typeof import("@theatre/studio").default;
declare global {
  interface Window {
    /** Dev only: lets scripts (and you, in the console) save or drive Theatre. */
    __bitreelTheatre?: {
      studio: Studio;
      save: () => Promise<string[]>;
      /** "<slug>/<sceneId>" → the scene's Camera object (for scripted edits). */
      cameras: Map<string, TheatreCamera>;
    };
  }
}

const studioWanted = () => {
  const env = getRemotionEnvironment();
  return env.isStudio && !env.isRendering && !env.isReadOnlyStudio;
};

const SAVE_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path fill="currentColor" d="M2 1h10l3 3v11H1V1zm2 1v4h7V2zm1 8v4h6v-4z"/></svg>';

const projects = new Map<string, IProject>();
const cameras = new Map<string, TheatreCamera>();

const saveAll = async (studio: Studio) => {
  const written: string[] = [];
  for (const slug of projects.keys()) {
    const filePath = `${slug}/theatre/state.json`;
    const json = studio.createContentOfSaveFile(theatreProjectId(slug));
    await writeStaticFile({
      filePath,
      contents: JSON.stringify(json, null, 2) + "\n",
    });
    written.push(filePath);
  }
  console.info(`[bitreel] saved ${written.join(", ")}`);
  return written;
};

// Studio must attach before projects are created, so creation waits for it.
let studioReady: Promise<void> | null = null;
const ensureStudio = () => {
  if (!studioReady)
    studioReady = studioWanted()
      ? import("@theatre/studio").then(({ default: studio }) => {
          studio.extend({
            id: "bitreel-save",
            toolbars: {
              global(set) {
                set([
                  {
                    type: "Icon",
                    title: "Save camera → projects/<slug>/theatre/state.json",
                    svgSource: SAVE_ICON,
                    onClick: () => void saveAll(studio),
                  },
                ]);
                return () => {};
              },
            },
          });
          studio.initialize();
          window.__bitreelTheatre = {
            studio,
            save: () => saveAll(studio),
            cameras,
          };
        })
      : Promise.resolve();
  return studioReady;
};

const projectFor = async (slug: string) => {
  await ensureStudio();
  let p = projects.get(slug);
  if (!p) {
    p = getTheatreProject(slug, STATES[slug]);
    projects.set(slug, p);
  }
  await p.ready;
  return p;
};

/**
 * Camera pose from Theatre.js at `seconds` into the scene, or null while the
 * project loads (the render waits for it with delayRender) or when off.
 */
export const useTheatreCamera = (opts: {
  enabled: boolean;
  slug: string;
  sceneId: string;
  base: CamPose;
  seconds: number;
}): CamPose | null => {
  const { enabled, slug, sceneId, base, seconds } = opts;
  const { delayRender, continueRender } = useDelayRender();
  const [project, setProject] = useState<IProject | null>(() =>
    enabled ? (projects.get(slug)?.isReady ? projects.get(slug)! : null) : null,
  );

  useLayoutEffect(() => {
    if (!enabled || project) return;
    const handle = delayRender(`Loading Theatre.js project ${slug}`);
    let alive = true;
    projectFor(slug).then(
      (p) => {
        if (alive) setProject(p);
        continueRender(handle);
      },
      (err) => {
        console.error("[bitreel] Theatre.js failed", err);
        continueRender(handle);
      },
    );
    return () => {
      alive = false;
    };
  }, [enabled, project, slug, delayRender, continueRender]);

  const baseKey = JSON.stringify(base);
  const cam = useMemo(
    () =>
      project ? cameraObject(project, sceneId, JSON.parse(baseKey)) : null,
    [project, sceneId, baseKey],
  );

  // Studio: re-render when the camera is edited in the Theatre.js panel.
  const [, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!cam || !studioWanted()) return;
    cameras.set(`${slug}/${sceneId}`, cam.obj);
    return cam.obj.onValuesChange(() => bump());
  }, [cam, slug, sceneId]);

  return cam ? theatreCameraAt(cam.sheet, cam.obj, seconds) : null;
};
