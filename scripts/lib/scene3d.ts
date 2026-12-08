/**
 * Node side of the 3D path: the same pure functions the bundle uses
 * (scenes/3d/motion.ts, three/camera3d.ts, the Theatre.js adapter core), so
 * validate and QA see the camera and label positions the render will show.
 */
import fs from "node:fs";
import path from "node:path";
import {
  anchorWorld,
  autoCamera,
  baseCameraKey,
  is3d,
  progressAt,
  type Scene3d,
} from "../../remotion/src/scenes/3d/motion";
import type { Scene, Storyboard } from "../../remotion/src/schema/storyboard";
import { projectPoint, type CamPose } from "../../remotion/src/three/camera3d";
import {
  bakePath,
  BakeSchema,
  type Bake,
} from "../../remotion/src/three/adapters/physics";
import {
  cameraObject,
  getTheatreProject,
  theatreCameraAt,
} from "../../remotion/src/three/adapters/theatre-core";
import { projectDir } from "./project";

export const theatreStatePath = (slug: string) =>
  path.join(projectDir(slug), "theatre", "state.json");

/** sceneId → camera pose at a scene time (seconds), for scenes in "theatre" mode. */
export type TheatreCams = Map<string, (seconds: number) => CamPose>;

/** Loads projects/<slug>/theatre/state.json (if any) with @theatre/core. */
export const loadTheatreCams = async (
  sb: Storyboard,
  ease: (t: number) => number,
): Promise<TheatreCams> => {
  const cams: TheatreCams = new Map();
  const scenes = sb.scenes.filter(
    (s): s is Scene3d => is3d(s) && s.camera.mode === "theatre",
  );
  if (!scenes.length) return cams;
  const file = theatreStatePath(sb.slug);
  const state = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : undefined;
  const project = getTheatreProject(sb.slug, state);
  await project.ready;
  for (const scene of scenes) {
    const { sheet, obj } = cameraObject(
      project,
      scene.id,
      baseCameraKey(scene, ease),
    );
    cams.set(scene.id, (seconds) => theatreCameraAt(sheet, obj, seconds));
  }
  return cams;
};

/** Camera pose of a 3D scene at a scene-local frame (Theatre.js or auto). */
export const poseAt = (
  sb: Storyboard,
  scene: Scene3d,
  frame: number,
  durationInFrames: number,
  ease: (t: number) => number,
  theatre?: TheatreCams,
): CamPose => {
  const cam = scene.camera.mode === "theatre" ? theatre?.get(scene.id) : null;
  return cam
    ? cam(frame / sb.fps)
    : autoCamera(scene, progressAt(frame, durationInFrames), ease);
};

/**
 * Screen position (frame fractions) of each label of a scene at a frame:
 * 3D labels with `anchor3d` are projected; others use `anchor` as is.
 * null = behind the camera (hidden).
 */
export const labelScreens = (
  sb: Storyboard,
  scene: Scene,
  frame: number,
  durationInFrames: number,
  ease: (t: number) => number,
  theatre?: TheatreCams,
): ([number, number] | null)[] | null => {
  if (!is3d(scene)) return null;
  const pose = poseAt(sb, scene, frame, durationInFrames, ease, theatre);
  const u = progressAt(frame, durationInFrames);
  return scene.labels.map((label) => {
    const world = anchorWorld(scene, label, u, ease);
    return world
      ? projectPoint(pose, sb.width / sb.height, world)
      : label.anchor;
  });
};

/** projects/<slug>/physics/<sceneId>.json, or null if missing or invalid. */
export const loadBake = (slug: string, sceneId: string): Bake | null => {
  const file = path.join(projectDir(slug), bakePath(sceneId));
  if (!fs.existsSync(file)) return null;
  const parsed = BakeSchema.safeParse(
    JSON.parse(fs.readFileSync(file, "utf8")),
  );
  return parsed.success ? parsed.data : null;
};
