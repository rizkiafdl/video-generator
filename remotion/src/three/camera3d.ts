import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from "three";
import type { CameraKey } from "../schema/storyboard";

/**
 * 3D camera math (SPEC §9). Pure: the same inputs give the same pose, so the
 * render, the 3D→2D label projection and Node QA agree on every frame.
 */

export type Vec3 = [number, number, number];
export type CamPose = { position: Vec3; target: Vec3; fov: number };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: Vec3, b: Vec3, k: number): Vec3 => [
  lerp(a[0], b[0], k),
  lerp(a[1], b[1], k),
  lerp(a[2], b[2], k),
];

/**
 * Pose at `u` (0–1 of the scene) on a keyframe path. Before the first key and
 * after the last one the camera holds; between keys it eases.
 */
export const poseOnPath = (
  keys: readonly CameraKey[],
  u: number,
  ease: (t: number) => number,
): CamPose => {
  if (keys.length === 0)
    return { position: [0, 0, 8], target: [0, 0, 0], fov: 35 };
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  if (u <= sorted[0].at || sorted.length === 1) return toPose(sorted[0]);
  const last = sorted[sorted.length - 1];
  if (u >= last.at) return toPose(last);
  const i = sorted.findIndex((k) => k.at > u) - 1;
  const a = sorted[i];
  const b = sorted[i + 1];
  const k = ease((u - a.at) / Math.max(1e-6, b.at - a.at));
  return {
    position: lerp3(a.position, b.position, k),
    target: lerp3(a.target, b.target, k),
    fov: lerp(a.fov, b.fov, k),
  };
};

const toPose = (k: CameraKey): CamPose => ({
  position: k.position,
  target: k.target,
  fov: k.fov,
});

/** Camera rotation that looks from `position` at `target` (y up). */
export const lookQuaternion = (pose: CamPose): Quaternion => {
  const m = new Matrix4().lookAt(
    new Vector3(...pose.position),
    new Vector3(...pose.target),
    new Vector3(0, 1, 0),
  );
  return new Quaternion().setFromRotationMatrix(m);
};

export const NEAR = 0.1;
export const FAR = 200;

/** A three.js camera in `pose`, for projection outside the canvas. */
export const makeCamera = (pose: CamPose, aspect: number) => {
  const cam = new PerspectiveCamera(pose.fov, aspect, NEAR, FAR);
  cam.position.set(...pose.position);
  cam.quaternion.copy(lookQuaternion(pose));
  cam.updateMatrixWorld(true);
  cam.updateProjectionMatrix();
  return cam;
};

/**
 * World point → screen point in frame fractions ([0,0] top-left).
 * null when the point is behind the camera.
 */
export const projectPoint = (
  pose: CamPose,
  aspect: number,
  world: Vec3,
): [number, number] | null => {
  const cam = makeCamera(pose, aspect);
  const v = new Vector3(...world);
  const inView = v.clone().applyMatrix4(cam.matrixWorldInverse);
  if (inView.z >= -NEAR) return null;
  v.project(cam);
  return [(v.x + 1) / 2, (1 - v.y) / 2];
};
