import { z } from "zod";
import { defineAsset } from "../../../remotion/src/assets/defineAsset";
import {
  disc,
  impact,
  pointAt,
  resample,
  resampleBy,
  sparks,
  tube,
  type Pt,
} from "../../../remotion/src/assets/draw";

/**
 * Side view of an arm, seen from the inside. The ELBOW is at (0, 0): the upper
 * arm goes left to the shoulder, the forearm goes right and bends up by
 * `bend` degrees. The back of the elbow (the "funny bone" spot) is at the
 * bottom, about (0, 13).
 *
 * `xray` shows the bones (humerus with its inner bump, forearm bones) and the
 * ulnar nerve, which runs just under the skin behind the bump.
 * Anchor points for labels (scale 1, bend 0): nerve on upper arm ≈ (-60, 8),
 * bump ≈ (0, 5), funny-bone spot ≈ (0, 12), hand ≈ (112, 0).
 * Reskinnable: skin, muscle, bone, accent (nerve), label (blips).
 */
export default defineAsset({
  name: "Arm",
  kind: "2d",
  schema: z.object({
    upper: z
      .number()
      .min(60)
      .max(260)
      .default(200)
      .describe("Upper arm length (long = the shoulder stays off-frame)"),
    bend: z
      .number()
      .min(0)
      .max(150)
      .default(20)
      .describe("Elbow bend in degrees (forearm rises)"),
    xray: z.boolean().default(true).describe("Show bones and the nerve"),
    pulses: z
      .number()
      .int()
      .min(0)
      .max(6)
      .default(0)
      .describe("Signal blips along the nerve (xray)"),
    squash: z
      .number()
      .min(0)
      .max(1)
      .default(0)
      .describe("Nerve pinched at the elbow (xray)"),
    zap: z.number().min(0).max(1).default(0).describe("Sparks at the elbow"),
    hitAt: z
      .number()
      .min(-1)
      .max(60)
      .default(-1)
      .describe("Scene time (s) the elbow gets bumped. -1 = none"),
  }),
  draw: (ctx, p, { t, paint }) => {
    const hit = impact(t, p.hitAt, 0.6);
    const zap = Math.min(1, p.zap + hit);
    const squash = Math.min(1, p.squash + hit * 0.8);

    const b = (-p.bend * Math.PI) / 180;
    const d = { x: Math.cos(b), y: Math.sin(b) }; // forearm direction
    const n = { x: -Math.sin(b), y: Math.cos(b) }; // forearm "underside" normal
    const along = (s: number, off = 0): Pt => ({
      x: d.x * s + n.x * off,
      y: d.y * s + n.y * off,
    });
    const SHOULDER = -p.upper;
    const UPPER_N = Math.round(p.upper / 3);
    const FOREARM = 96;

    // Skin: upper arm (thicker), elbow, forearm (tapering to the wrist), hand.
    const upper = resample(
      [
        { x: SHOULDER, y: 0 },
        { x: 0, y: 0 },
      ],
      UPPER_N,
    ).map((q, i) => ({ ...q, r: 17 - (i / UPPER_N) * 4 }));
    const fore = resample([{ x: 0, y: 0 }, along(FOREARM)], 36).map((q, i) => ({
      ...q,
      r: 13 - (i / 36) * 4,
    }));
    const hand = along(FOREARM + 12);
    tube(ctx, [...upper, ...fore], paint, "skin");
    // Hand: mitten + thumb, on the forearm axis.
    ctx.save();
    ctx.translate(hand.x, hand.y);
    ctx.rotate(b);
    ctx.fillStyle = paint("skin", -1);
    ctx.beginPath();
    ctx.ellipse(1, 2, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint("skin", 0);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-3, -8, 6, 3, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (p.xray) {
      // Flesh window inside the skin.
      for (const q of [...upper.slice(1), ...fore.slice(0, -2)])
        disc(ctx, q.x, q.y + 0.5, q.r * 0.72, paint("muscle", -1));

      // Humerus: shaft + the inner bump (medial epicondyle) at the elbow.
      const hum = resampleBy(
        [
          { x: SHOULDER + 10, y: -2 },
          { x: -4, y: 0 },
        ],
        1,
      ).map((q) => ({ ...q, r: 4.2 }));
      tube(ctx, hum, paint, "bone", false);
      disc(ctx, -2, 3, 6.5, paint("bone", -1));
      disc(ctx, -2, 2, 5.5, paint("bone", 0));
      disc(ctx, -3, 0, 2, paint("bone", 1));
      // Forearm bones (ulna + radius).
      for (const off of [-3.5, 3])
        tube(
          ctx,
          resampleBy([along(6, off), along(FOREARM - 4, off * 0.6)], 1).map(
            (q) => ({ ...q, r: 2.4 }),
          ),
          paint,
          "bone",
          false,
        );

      // Ulnar nerve: along the underside, dips behind the bump at the elbow.
      const path: Pt[] = [
        { x: SHOULDER + 14, y: 8 },
        { x: -16, y: 9 },
        { x: -6, y: 11.5 },
        { x: 0, y: 12 },
        along(7, 10),
        along(30, 7),
        along(FOREARM - 2, 4),
        along(FOREARM + 14, 5),
      ];
      const nerve = resampleBy(path, 0.75).map((q) => {
        const pinch = Math.exp(-((Math.hypot(q.x, q.y - 12) / 6) ** 2));
        return { ...q, r: 1.9 * (1 - squash * 0.55 * pinch) };
      });
      tube(ctx, nerve, paint, "accent", false);
      for (let k = 0; k < p.pulses; k++) {
        const u = (((t * 0.45 + k / p.pulses) % 1) + 1) % 1;
        const q = pointAt(path, u);
        disc(ctx, q.x, q.y, 2.2, paint("label", 0));
      }
    }

    if (zap > 0.05) {
      const step = Math.floor(t * 10);
      sparks(ctx, 0, 13, 10 + zap * 12, 8, step, paint("accent", 1), 2);
      if (zap > 0.5)
        sparks(ctx, 0, 13, 7 + zap * 6, 6, step + 3, paint("label", 0));
    }
  },
});
