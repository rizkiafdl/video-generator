import { z } from "zod";
import { defineAsset } from "../../../remotion/src/assets/defineAsset";
import {
  disc,
  impact,
  sparks,
  tube,
  type TubePt,
} from "../../../remotion/src/assets/draw";

/**
 * A nerve cable, left to right, centred on (0, 0). Signal blips run along it.
 * `squash` pinches the middle (a nerve pressed against bone); `hitAt` makes it
 * pinch and flash at that scene time. Reskinnable: accent (nerve), label (blips).
 */
export default defineAsset({
  name: "Nerve",
  kind: "2d",
  schema: z.object({
    length: z.number().min(20).max(300).default(160),
    thickness: z.number().min(3).max(40).default(10),
    wave: z.number().min(0).max(1).default(0.3).describe("Idle sway"),
    pulses: z
      .number()
      .int()
      .min(0)
      .max(8)
      .default(3)
      .describe("Signal blips running left → right"),
    speed: z.number().min(0).max(4).default(1).describe("Blip speed"),
    squash: z
      .number()
      .min(0)
      .max(1)
      .default(0)
      .describe("Constant pinch at the middle"),
    zap: z.number().min(0).max(1).default(0).describe("Constant sparks"),
    hitAt: z
      .number()
      .min(-1)
      .max(60)
      .default(-1)
      .describe("Scene time (s) of a hit: pinch + flash. -1 = none"),
  }),
  draw: (ctx, p, { t, paint }) => {
    const hit = impact(t, p.hitAt, 0.6);
    const squash = Math.min(1, p.squash + hit * 0.8);
    const zap = Math.min(1, p.zap + hit);
    const N = 60;
    const pinchW = p.thickness * 1.4;
    const pts: TubePt[] = Array.from({ length: N + 1 }, (_, i) => {
      const u = i / N;
      const x = (u - 0.5) * p.length;
      const pinch = Math.exp(-((x / pinchW) ** 2));
      // Pressed flat in the middle, bulging just beside it.
      const bulge = Math.exp(-(((Math.abs(x) - pinchW * 1.3) / pinchW) ** 2));
      const r =
        (p.thickness / 2) * (1 - squash * 0.65 * pinch + squash * 0.25 * bulge);
      const y =
        Math.sin(u * Math.PI * 2 + t * 1.6) * p.thickness * 0.25 * p.wave +
        squash * pinch * p.thickness * 0.2;
      return { x, y, r };
    });

    tube(ctx, pts, paint, "accent");
    // Fascicle stripes: the bundle of fibres inside.
    for (let i = 2; i < N - 1; i += 3) {
      const q = pts[i];
      ctx.fillStyle = paint("accent", -1);
      ctx.fillRect(q.x, q.y - q.r * 0.15, 1.5, 1);
    }

    // Signal blips.
    for (let k = 0; k < p.pulses; k++) {
      const u = (((t * 0.6 * p.speed + k / p.pulses) % 1) + 1) % 1;
      const q = pts[Math.round(u * N)];
      disc(ctx, q.x, q.y - q.r * 0.1, q.r * 0.55, paint("label", 0));
    }

    if (zap > 0.05) {
      const step = Math.floor(t * 10);
      const mid = pts[N / 2];
      sparks(
        ctx,
        mid.x,
        mid.y,
        p.thickness * (1.2 + zap * 1.6),
        8,
        step,
        paint("accent", 1),
        Math.max(1, p.thickness * 0.15),
      );
      if (zap > 0.5)
        sparks(
          ctx,
          mid.x,
          mid.y,
          p.thickness * (0.9 + zap),
          6,
          step + 3,
          paint("label", 0),
        );
    }
  },
});
