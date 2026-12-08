import { random } from "remotion";
import type { Vec3 } from "../camera3d";

/**
 * Seeded particles (SPEC §4): each particle's state is computed from
 * (seed, id, t) directly — no positions carried from frame to frame.
 * `t` is seconds (from the frame); the motion loops every `period` seconds.
 */
export const particleAt = (
  seed: string,
  id: number,
  t: number,
  opts: { box: Vec3; velocity: Vec3; period: number },
): { position: Vec3; phase: number } => {
  const r = (k: string) => random(`${seed}-${id}-${k}`);
  const offset = r("t") * opts.period;
  const phase = (((t + offset) % opts.period) + opts.period) % opts.period;
  const start: Vec3 = [
    (r("x") - 0.5) * opts.box[0],
    (r("y") - 0.5) * opts.box[1],
    (r("z") - 0.5) * opts.box[2],
  ];
  return {
    position: [
      start[0] + opts.velocity[0] * phase,
      start[1] + opts.velocity[1] * phase,
      start[2] + opts.velocity[2] * phase,
    ],
    phase: phase / opts.period,
  };
};
