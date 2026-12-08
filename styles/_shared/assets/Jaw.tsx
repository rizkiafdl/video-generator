import { z } from "zod";
import { defineAsset } from "../../../remotion/src/assets/defineAsset";

/**
 * Front view into a sucker: three toothed jaws in a Y, sawing back and forth.
 * Reskinnable: creature (lip), muscle (cavity, jaws), bone (teeth), blood (cut).
 */
export default defineAsset({
  name: "Jaw",
  kind: "2d",
  schema: z.object({
    radius: z.number().min(20).max(160).default(70),
    teeth: z.number().int().min(4).max(30).default(14),
    saw: z.number().min(0).max(1).default(1).describe("Sawing amplitude"),
    cut: z.boolean().default(true).describe("Show the Y-shaped cut"),
  }),
  draw: (ctx, p, { t, paint }) => {
    const R = p.radius;
    // Lip and cavity.
    ctx.fillStyle = paint("creature", 0);
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = paint("creature", 1);
    ctx.beginPath();
    ctx.arc(0, -R * 0.06, R * 0.9, Math.PI * 1.1, Math.PI * 1.9);
    ctx.lineTo(0, -R * 0.06);
    ctx.fill();
    ctx.fillStyle = paint("muscle", -1);
    ctx.beginPath();
    ctx.arc(0, 0, R * 0.76, 0, Math.PI * 2);
    ctx.fill();

    if (p.cut) {
      ctx.strokeStyle = paint("blood", 0);
      ctx.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * R * 0.6, Math.sin(a) * R * 0.6);
        ctx.stroke();
      }
    }

    // Three jaws, 120° apart, each rocking like a saw.
    for (let k = 0; k < 3; k++) {
      const a =
        -Math.PI / 2 +
        (k * 2 * Math.PI) / 3 +
        Math.sin(t * 7 + k * 2.1) * 0.14 * p.saw;
      ctx.save();
      ctx.rotate(a);
      // Local frame: +x points from the centre to the rim.
      const cx = R * 0.48;
      ctx.fillStyle = paint("muscle", 0);
      ctx.beginPath();
      ctx.ellipse(cx, 0, R * 0.26, R * 0.17, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = paint("muscle", 1);
      ctx.beginPath();
      ctx.ellipse(
        cx + R * 0.04,
        -R * 0.05,
        R * 0.15,
        R * 0.07,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      // Teeth along the inner (centre-facing) arc.
      for (let i = 0; i < p.teeth; i++) {
        const s = (i / (p.teeth - 1) - 0.5) * 1.9;
        const bx = cx - Math.cos(s) * R * 0.26;
        const by = Math.sin(s) * R * 0.17;
        const nx = -Math.cos(s);
        const ny = Math.sin(s) * 0.6;
        ctx.fillStyle = paint("bone", i % 2 ? 0 : 1);
        ctx.beginPath();
        ctx.moveTo(bx - ny * 2, by + nx * 2);
        ctx.lineTo(bx + nx * 5, by + ny * 5);
        ctx.lineTo(bx + ny * 2, by - nx * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  },
});
