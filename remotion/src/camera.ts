import { interpolate } from "remotion";
import type { Scene } from "./schema/storyboard";

/**
 * 2D camera (SPEC §9, mode "auto"): zoom eases from zoom[0] to zoom[1] over the
 * scene, scaling around `focus`. Pure function of the frame.
 */
export type Cam2d = { zoom: number; focus: [number, number] };

export const camera2d = (
  camera: Scene["camera"],
  frame: number,
  durationInFrames: number,
  opts: { ease: (t: number) => number; maxZoom: number },
): Cam2d => {
  const [z0, z1] = camera.zoom.map((z) => Math.min(z, opts.maxZoom));
  const zoom = interpolate(
    frame,
    [0, Math.max(1, durationInFrames - 1)],
    [z0, z1],
    {
      easing: opts.ease,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  return { zoom, focus: camera.focus };
};

/** World point (frame fractions) → screen point (frame fractions). */
export const project = (
  cam: Cam2d,
  [x, y]: readonly [number, number],
): [number, number] => [
  cam.focus[0] + (x - cam.focus[0]) * cam.zoom,
  cam.focus[1] + (y - cam.focus[1]) * cam.zoom,
];
