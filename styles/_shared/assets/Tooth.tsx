import { z } from "zod";
import { defineAsset } from "../../../remotion/src/assets/defineAsset";

/** One tooth, tip up. Reskinnable: bone (enamel), muscle (gum). */
export default defineAsset({
  name: "Tooth",
  kind: "2d",
  schema: z.object({
    size: z.number().min(8).max(160).default(40),
    gum: z.boolean().default(true),
  }),
  draw: (ctx, p, { paint }) => {
    const s = p.size;
    const g = ctx.createLinearGradient(-s / 2, 0, s / 2, 0);
    g.addColorStop(0, paint("bone", 1));
    g.addColorStop(0.6, paint("bone", 0));
    g.addColorStop(1, paint("bone", -1));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-s * 0.32, s * 0.4);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.1, 0, -s * 0.6);
    ctx.quadraticCurveTo(s * 0.3, -s * 0.1, s * 0.32, s * 0.4);
    ctx.closePath();
    ctx.fill();
    if (p.gum) {
      ctx.fillStyle = paint("muscle", 0);
      ctx.fillRect(-s * 0.45, s * 0.36, s * 0.9, s * 0.16);
      ctx.fillStyle = paint("muscle", 1);
      ctx.fillRect(-s * 0.45, s * 0.36, s * 0.9, Math.max(1, s * 0.04));
    }
  },
});
