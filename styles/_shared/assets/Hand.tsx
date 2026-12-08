import { z } from "zod";
import { defineAsset } from "../../../remotion/src/assets/defineAsset";
import {
  disc,
  sparks,
  tube,
  resample,
} from "../../../remotion/src/assets/draw";

/**
 * An open hand, palm towards the viewer, fingers up, centred on the palm.
 * Thumb on the left, pinky on the right.
 * `highlight: "ulnar"` colors the ulnar nerve's skin area (pinky + the pinky
 * half of the ring finger); `tingle` adds flickering sparks there.
 * Label anchors (scale 1): pinky tip ≈ (17, -46), ring tip ≈ (7, -55),
 * palm ≈ (0, 4). Reskinnable: skin, accent, label.
 */
const FINGERS = [
  // x at the base, length, width: index, middle, ring, pinky.
  { x: -13, len: 30, w: 8.5 },
  { x: -3.5, len: 34, w: 9 },
  { x: 6, len: 31, w: 8.5 },
  { x: 15, len: 23, w: 7.5 },
];
const BASE_Y = -16;

export default defineAsset({
  name: "Hand",
  kind: "2d",
  schema: z.object({
    highlight: z.enum(["none", "ulnar"]).default("none"),
    tingle: z
      .number()
      .min(0)
      .max(1)
      .default(0)
      .describe("Sparks on the highlighted fingers"),
    spread: z.number().min(0).max(1).default(0.4).describe("Finger spread"),
  }),
  draw: (ctx, p, { t, paint }) => {
    const finger = (i: number) => {
      const f = FINGERS[i];
      const tilt = (i - 1.5) * 0.09 * p.spread;
      return {
        base: { x: f.x, y: BASE_Y },
        tip: {
          x: f.x + Math.sin(tilt) * f.len,
          y: BASE_Y - Math.cos(tilt) * f.len,
        },
        w: f.w,
      };
    };
    const capsule = (
      a: { x: number; y: number },
      b: { x: number; y: number },
      r: number,
      key: "skin" | "accent",
    ) =>
      tube(
        ctx,
        resample([a, b], 16).map((q) => ({ ...q, r })),
        paint,
        key,
      );

    // Wrist.
    tube(
      ctx,
      resample(
        [
          { x: 0, y: 22 },
          { x: 0, y: 32 },
        ],
        6,
      ).map((q) => ({ ...q, r: 14 })),
      paint,
      "skin",
    );

    // Thumb (behind the palm edge).
    capsule({ x: -16, y: 10 }, { x: -31, y: -10 }, 5, "skin");

    // Fingers. The pinky is fully in the ulnar area; the ring finger half.
    const ulnar = p.highlight === "ulnar";
    FINGERS.forEach((_, i) => {
      const { base, tip, w } = finger(i);
      capsule(base, tip, w / 2, ulnar && i === 3 ? "accent" : "skin");
      if (ulnar && i === 2) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(base.x, tip.y - w, w, base.y - tip.y + w * 2);
        ctx.clip();
        capsule(base, tip, w / 2, "accent");
        ctx.restore();
      }
      // Knuckle creases.
      for (const k of [0.38, 0.68]) {
        const x = base.x + (tip.x - base.x) * k;
        const y = base.y + (tip.y - base.y) * k;
        ctx.fillStyle = paint(ulnar && i === 3 ? "accent" : "skin", -1);
        ctx.fillRect(x - w * 0.3, y, w * 0.6, 1);
      }
    });

    // Palm.
    ctx.fillStyle = paint("skin", -1);
    ctx.beginPath();
    ctx.roundRect(-20, -19, 42, 46, 12);
    ctx.fill();
    ctx.fillStyle = paint("skin", 0);
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 44, 12);
    ctx.fill();
    if (ulnar) {
      // Ulnar edge of the palm.
      ctx.fillStyle = paint("accent", 0);
      ctx.beginPath();
      ctx.roundRect(8, -20, 12, 44, [0, 12, 12, 0]);
      ctx.fill();
    }
    // Palm creases.
    ctx.fillStyle = paint("skin", -1);
    ctx.fillRect(-14, -6, 22, 1);
    ctx.fillRect(-12, 4, 18, 1);
    ctx.fillRect(-10, 10, 1, 12);
    if (ulnar && p.tingle > 0) {
      const step = Math.floor(t * 8);
      const spots = [
        finger(3).tip,
        finger(2).tip,
        { x: 14, y: -2 },
        { x: 15, y: 14 },
      ];
      spots.forEach((s, i) => {
        if ((step + i) % 3 === 2) return; // flicker
        sparks(
          ctx,
          s.x,
          s.y,
          4 + p.tingle * 4,
          6,
          step + i,
          paint("label", 0),
          1.2,
        );
      });
      disc(ctx, finger(3).tip.x, finger(3).tip.y, 1.5, paint("label", 0));
    }
  },
});
