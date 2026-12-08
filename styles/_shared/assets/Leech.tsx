import { z } from "zod";
import { defineAsset } from "../../../remotion/src/assets/defineAsset";

/**
 * Side view of a leech, head at the left (-x), rear sucker at the right (+x).
 * Reskinnable: all colors from paint() (creature, accent, blood).
 */
export default defineAsset({
  name: "Leech",
  kind: "2d",
  schema: z.object({
    length: z.number().min(40).max(240).default(110),
    thickness: z.number().min(6).max(48).default(16),
    segments: z.number().int().min(6).max(40).default(16),
    wriggle: z.number().min(0).max(1).default(0.5),
    biting: z.boolean().default(false),
    bulge: z.number().min(0).max(1).default(0).describe("Blood-meal swelling"),
  }),
  draw: (ctx, p, { t, paint }) => {
    const N = 56;
    const pts = Array.from({ length: N + 1 }, (_, i) => {
      const u = i / N;
      const x = (u - 0.5) * p.length;
      let y =
        Math.sin(u * Math.PI * 2.4 - t * 4) * p.thickness * 0.35 * p.wriggle;
      if (p.biting && u < 0.18)
        y += ((0.18 - u) / 0.18) ** 2 * p.thickness * 0.9;
      const profile =
        0.42 + 0.58 * Math.sin(Math.PI * Math.min(1, u * 1.08)) ** 0.6;
      const r =
        (p.thickness / 2) *
        profile *
        (1 + p.bulge * 0.6 * Math.sin(Math.PI * u));
      return { u, x, y, r };
    });
    const disc = (x: number, y: number, r: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
      ctx.fill();
    };

    // Rear sucker (behind the body).
    const tail = pts[N];
    ctx.fillStyle = paint("creature", -1);
    ctx.beginPath();
    ctx.ellipse(
      tail.x + p.thickness * 0.15,
      tail.y,
      p.thickness * 0.4,
      p.thickness * 0.62,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    for (const q of pts)
      disc(q.x, q.y + q.r * 0.22, q.r, paint("creature", -1)); // belly shade
    for (const q of pts)
      disc(q.x, q.y - q.r * 0.05, q.r * 0.86, paint("creature", 0)); // body
    for (const q of pts)
      disc(q.x, q.y - q.r * 0.42, q.r * 0.3, paint("creature", 1)); // back highlight

    // Segment rings and spots.
    for (let k = 1; k < p.segments; k++) {
      const q = pts[Math.round((k / p.segments) * N)];
      ctx.fillStyle = paint("creature", -1);
      ctx.fillRect(q.x, q.y - q.r * 0.6, 1, q.r * 1.3);
      if (k % 2 === 0)
        disc(q.x + 2, q.y - q.r * 0.38, 1.2, paint("accent", -1));
    }

    // Front sucker.
    const head = pts[0];
    ctx.fillStyle = paint("creature", -1);
    ctx.beginPath();
    ctx.ellipse(
      head.x - 1,
      head.y + head.r * 0.3,
      head.r * 0.8,
      head.r * 1.05,
      0.3,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    if (p.biting) {
      // Drips below the mouth, cycling with t.
      for (let d = 0; d < 3; d++) {
        const phase = (t * 1.4 + d / 3) % 1;
        disc(
          head.x + d * 2 - 2,
          head.y + head.r + 3 + phase * 22,
          1.6 * (1 - phase * 0.4),
          paint("blood", 0),
        );
      }
    }
  },
});
