import { interpolate } from "remotion";
import { Euler, Matrix4, Quaternion, Vector3 } from "three";
import type {
  AssetPlacement,
  CameraKey,
  Label,
  Scene,
} from "../../schema/storyboard";
import { poseOnPath, type CamPose, type Vec3 } from "../../three/camera3d";

/**
 * Motion of the 3D templates as pure functions of the scene-local frame
 * (SPEC §4). The React templates, the label projection and Node QA all call
 * these, so a label anchor follows its part exactly.
 */

export type Scene3d = Extract<
  Scene,
  {
    template: "cutaway3d" | "exploded3d" | "orbitReveal" | "physicsDrop";
  }
>;

export const is3d = (scene: Scene): scene is Scene3d =>
  scene.renderer === "3d" &&
  ["cutaway3d", "exploded3d", "orbitReveal", "physicsDrop"].includes(
    scene.template,
  );

const DEG = Math.PI / 180;

/** Scene progress 0–1 at a scene-local frame. */
export const progressAt = (frame: number, durationInFrames: number) =>
  Math.min(1, Math.max(0, frame / Math.max(1, durationInFrames - 1)));

/** 0 → 1 between two scene fractions, eased. */
export const spanAt = (
  u: number,
  [a, b]: readonly [number, number],
  ease: (t: number) => number,
) =>
  interpolate(u, [a, Math.max(a + 1e-4, b)], [0, 1], {
    easing: ease,
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

/** How far apart the parts are (assets read it as `env.explode`). */
export const explodeAt = (
  scene: Scene3d,
  u: number,
  ease: (t: number) => number,
) =>
  scene.template === "exploded3d"
    ? scene.props.amount * spanAt(u, scene.props.explodeAt, ease)
    : 0;

/** Cut plane offset along the cut axis (cutaway3d), or null for no cut. */
export const cutAt = (
  scene: Scene3d,
  u: number,
  ease: (t: number) => number,
) => {
  if (scene.template !== "cutaway3d") return null;
  const [from, to] = scene.props.cut;
  return from + (to - from) * spanAt(u, scene.props.cutAt, ease);
};

/** Subject turn around the world y axis, in radians. */
export const spinAt = (scene: Scene3d, u: number) => scene.props.spin * DEG * u;

/** Default camera move per template when `camera.path` is empty. */
export const defaultPath = (scene: Scene3d): CameraKey[] => {
  const key = (at: number, position: Vec3, target: Vec3 = [0, 0, 0]) => ({
    at,
    position,
    target,
    fov: 35,
  });
  switch (scene.template) {
    case "cutaway3d":
      return [key(0, [0.6, 1, 9.5]), key(1, [0.4, 0.6, 7.5])];
    case "exploded3d":
      return [key(0, [3.6, 2.4, 8.5]), key(1, [2.8, 1.8, 7.4])];
    case "physicsDrop":
      return [
        key(0, [0, 4.2, 10.5], [0, 1, 0]),
        key(1, [0, 3.2, 9], [0, 0.6, 0]),
      ];
    case "orbitReveal": {
      const p = scene.props;
      return [0, 0.25, 0.5, 0.75, 1].map((at) => {
        const a = (p.startAngle + p.orbit * at) * DEG;
        return {
          at,
          position: [
            p.target[0] + Math.sin(a) * p.radius,
            p.target[1] + p.height,
            p.target[2] + Math.cos(a) * p.radius,
          ] as Vec3,
          target: p.target,
          fov: p.fov,
        };
      });
    }
  }
};

/** Auto camera (SPEC §9): the scene's `camera.path`, else the template default. */
export const autoCamera = (
  scene: Scene3d,
  u: number,
  ease: (t: number) => number,
): CamPose => {
  if (scene.camera.path.length) return poseOnPath(scene.camera.path, u, ease);
  if (scene.template === "orbitReveal") {
    // An orbit is a circle, not a chain of straight lines: compute it directly.
    const p = scene.props;
    const a = (p.startAngle + p.orbit * ease(u)) * DEG;
    return {
      position: [
        p.target[0] + Math.sin(a) * p.radius,
        p.target[1] + p.height,
        p.target[2] + Math.cos(a) * p.radius,
      ],
      target: p.target,
      fov: p.fov,
    };
  }
  return poseOnPath(defaultPath(scene), u, ease);
};

/** First pose of the auto camera: the starting point Theatre.js edits. */
export const baseCameraKey = (
  scene: Scene3d,
  ease: (t: number) => number,
): CamPose => autoCamera(scene, 0, ease);

/** Placement transform of a 3D asset at spin `spin` (radians). */
export const placementMatrix = (a: AssetPlacement, spin: number) => {
  const local = new Matrix4().compose(
    new Vector3(...a.at),
    new Quaternion().setFromEuler(
      new Euler(a.turn[0] * DEG, a.turn[1] * DEG, a.turn[2] * DEG),
    ),
    new Vector3(a.flip ? -a.scale : a.scale, a.scale, a.scale),
  );
  return new Matrix4().makeRotationY(spin).multiply(local);
};

/** World position of a 3D label anchor at progress `u`. */
export const anchorWorld = (
  scene: Scene3d,
  label: Label,
  u: number,
  ease: (t: number) => number,
): Vec3 | null => {
  if (!label.anchor3d) return null;
  const asset = scene.assets[label.on];
  const explode = explodeAt(scene, u, ease);
  const local = new Vector3(
    label.anchor3d[0] + label.explode[0] * explode,
    label.anchor3d[1] + label.explode[1] * explode,
    label.anchor3d[2] + label.explode[2] * explode,
  );
  if (asset) local.applyMatrix4(placementMatrix(asset, spinAt(scene, u)));
  return [local.x, local.y, local.z];
};
