import { random } from "remotion";
import { Euler, Quaternion } from "three";
import { z } from "zod";
import type { PhysicsDropProps } from "../../schema/templates";
import type { PaletteKey } from "../../schema/tokens";
import type { Vec3 } from "../camera3d";

/**
 * Rapier physics (SPEC §4): baked offline by `npm run bake <slug> <sceneId>`
 * (scripts/bake-physics.ts) into projects/<slug>/physics/<sceneId>.json, then
 * played back here by frame. Nothing is simulated during render, so scrubbing
 * backwards shows exactly the same pose as playing forwards.
 */

export type DropProps = z.infer<typeof PhysicsDropProps>;
export type Quat = [number, number, number, number];

export const BAKE_VERSION = 1;

export const BakeSchema = z.object({
  version: z.literal(BAKE_VERSION),
  sceneId: z.string(),
  fps: z.number().int(),
  /** Hash of the inputs (physicsSpec); a mismatch means the bake is stale. */
  hash: z.string(),
  frames: z.number().int().min(1),
  bodies: z.number().int().min(0),
  /** frames × bodies × [x, y, z, qx, qy, qz, qw], rounded. */
  data: z.array(z.number()),
});
export type Bake = z.infer<typeof BakeSchema>;

export type BodySpec = {
  group: number;
  shape: "box" | "ball" | "cylinder";
  size: Vec3;
  color: PaletteKey;
  position: Vec3;
  quaternion: Quat;
};

/** Start poses of every body: seeded, so the bake and the fallback agree. */
export const initialBodies = (p: DropProps): BodySpec[] =>
  p.groups.flatMap((g, gi) =>
    Array.from({ length: g.count }, (_, i) => {
      const r = (k: string) => random(`${p.seed}-${gi}-${i}-${k}`);
      const q = new Quaternion().setFromEuler(
        new Euler(
          r("rx") * Math.PI * 2,
          r("ry") * Math.PI * 2,
          r("rz") * Math.PI * 2,
        ),
      );
      return {
        group: gi,
        shape: g.shape,
        size: g.size,
        color: g.color,
        position: [
          (r("x") - 0.5) * g.spread[0],
          g.height + r("y") * g.spread[1],
          (r("z") - 0.5) * g.spread[2],
        ] as Vec3,
        quaternion: [q.x, q.y, q.z, q.w] as Quat,
      };
    }),
  );

/** Inputs that change the simulation. */
export const physicsSpec = (p: DropProps, fps: number) => ({
  v: BAKE_VERSION,
  fps,
  seed: p.seed,
  groups: p.groups,
  tray: p.tray,
  gravity: p.gravity,
  bounce: p.bounce,
  delay: p.delay,
});

/** FNV-1a, 32 bit, hex. Same in Node and the bundle. */
export const hashSpec = (spec: unknown) => {
  let h = 0x811c9dc5;
  for (const c of JSON.stringify(spec)) {
    h ^= c.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
};

export const bakePath = (sceneId: string) => `physics/${sceneId}.json`;

export type BakeStatus = "missing" | "stale" | "fresh";
export const bakeStatus = (
  bake: Bake | null | undefined,
  p: DropProps,
  fps: number,
): BakeStatus =>
  !bake
    ? "missing"
    : bake.hash === hashSpec(physicsSpec(p, fps))
      ? "fresh"
      : "stale";

/**
 * Pose of body `i` at a scene-local frame (fractional frames, e.g. slow-mo,
 * blend the two nearest baked frames). Frames past the end hold the last pose
 * (bodies have settled); no bake = the start pose.
 */
export const bodyAt = (
  bake: Bake | null,
  start: BodySpec,
  i: number,
  frame: number,
): { position: Vec3; quaternion: Quat } => {
  if (!bake || i >= bake.bodies)
    return { position: start.position, quaternion: start.quaternion };
  const f = Math.min(Math.max(0, frame), bake.frames - 1);
  const f0 = Math.floor(f);
  const f1 = Math.min(f0 + 1, bake.frames - 1);
  const k = f - f0;
  const d = bake.data;
  const o0 = (f0 * bake.bodies + i) * 7;
  const o1 = (f1 * bake.bodies + i) * 7;
  const lerp = (j: number) => d[o0 + j] + (d[o1 + j] - d[o0 + j]) * k;
  // Quaternion nlerp along the short arc.
  const dot =
    d[o0 + 3] * d[o1 + 3] +
    d[o0 + 4] * d[o1 + 4] +
    d[o0 + 5] * d[o1 + 5] +
    d[o0 + 6] * d[o1 + 6];
  const sgn = dot < 0 ? -1 : 1;
  const q = [3, 4, 5, 6].map(
    (j) => d[o0 + j] + (sgn * d[o1 + j] - d[o0 + j]) * k,
  );
  const n = Math.hypot(...q) || 1;
  return {
    position: [lerp(0), lerp(1), lerp(2)],
    quaternion: [q[0] / n, q[1] / n, q[2] / n, q[3] / n],
  };
};

/** Static boxes (center, size) of the floor and the optional tray: same in the bake and the render. */
export const FLOOR_SIZE: Vec3 = [40, 0.2, 40];
const WALL = 0.15;
export const staticBoxes = (p: DropProps): { center: Vec3; size: Vec3 }[] => {
  const out: { center: Vec3; size: Vec3 }[] = [
    { center: [0, -FLOOR_SIZE[1] / 2, 0], size: FLOOR_SIZE },
  ];
  const t = p.tray;
  if (t) {
    out.push(
      { center: [0, WALL / 2, 0], size: [t[0], WALL, t[2]] },
      { center: [0, t[1] / 2, t[2] / 2], size: [t[0], t[1], WALL] },
      { center: [0, t[1] / 2, -t[2] / 2], size: [t[0], t[1], WALL] },
      { center: [t[0] / 2, t[1] / 2, 0], size: [WALL, t[1], t[2]] },
      { center: [-t[0] / 2, t[1] / 2, 0], size: [WALL, t[1], t[2]] },
    );
  }
  return out;
};
