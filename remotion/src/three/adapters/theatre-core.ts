import * as theatreNs from "@theatre/core";
import type { IProject, ISheet, ISheetObject } from "@theatre/core";
import type { CamPose, Vec3 } from "../camera3d";

/**
 * Theatre.js camera (SPEC §4, §9), the parts shared by the bundle and Node QA.
 * Frame-driven: `sequence.position = seconds`, then read the object's value.
 * Reading is synchronous and order-independent (checked in Node), so any
 * frame renders the same in any order.
 */

// @theatre/core is CommonJS: the bundler exposes named exports, Node ESM only `default`.
const core = (
  "getProject" in theatreNs
    ? theatreNs
    : (theatreNs as { default: unknown }).default
) as typeof theatreNs;

/** Empty but valid saved state: core-only projects need a state to become ready. */
export const EMPTY_STATE = {
  sheetsById: {},
  definitionVersion: "0.4.0",
  revisionHistory: [],
};

/** Theatre project ids must be 3–32 characters. */
export const theatreProjectId = (slug: string) => {
  if (slug.length <= 32) return slug.padEnd(3, "-");
  let h = 0;
  for (const c of slug) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `${slug.slice(0, 23)}-${h.toString(36).slice(0, 8)}`;
};

export const getTheatreProject = (slug: string, state: unknown): IProject =>
  core.getProject(theatreProjectId(slug), {
    state: (state ?? EMPTY_STATE) as never,
  });

const t = core.types;
const vec = (v: Vec3, nudge = 0.05) =>
  t.compound({
    x: t.number(v[0], { nudgeMultiplier: nudge }),
    y: t.number(v[1], { nudgeMultiplier: nudge }),
    z: t.number(v[2], { nudgeMultiplier: nudge }),
  });

const cameraProps = (base: CamPose) => ({
  position: vec(base.position),
  target: vec(base.target),
  fov: t.number(base.fov, { range: [5, 120] }),
});
export type TheatreCamera = ISheetObject<ReturnType<typeof cameraProps>>;

/** Sheet = scene id; object "Camera". Defaults = the scene's auto camera at frame 0. */
export const cameraObject = (
  project: IProject,
  sceneId: string,
  base: CamPose,
): { sheet: ISheet; obj: TheatreCamera } => {
  const sheet = project.sheet(sceneId.padEnd(3, "-"));
  const obj = sheet.object("Camera", cameraProps(base), { reconfigure: true });
  return { sheet, obj };
};

/** Camera pose at `seconds` into the scene. */
export const theatreCameraAt = (
  sheet: ISheet,
  obj: TheatreCamera,
  seconds: number,
): CamPose => {
  sheet.sequence.position = Math.max(0, seconds);
  const v = obj.value;
  return {
    position: [v.position.x, v.position.y, v.position.z],
    target: [v.target.x, v.target.y, v.target.z],
    fov: v.fov,
  };
};
