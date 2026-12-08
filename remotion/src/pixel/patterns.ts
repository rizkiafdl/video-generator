import type { PaletteKey } from "../schema/tokens";
import { parseColor, type ResolvedStyle } from "../style/resolve";
import type { DrawFn } from "./PixelCanvas";
import { BAYER4 } from "./quantize";

type Paint = ResolvedStyle["paint"];

/** Full-frame background fills shared by templates. Pure functions of t. */
export const drawBackground =
  (
    paint: Paint,
    key: PaletteKey,
    pattern: "grid" | "stripes" | "none" | "radial",
    t: number,
  ): DrawFn =>
  (ctx, { w, h, unit, pixel }) => {
    ctx.fillStyle = paint(key);
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = paint(key, 1);
    if (pattern === "grid") {
      const step = Math.round(18 * unit);
      const off = Math.round((t * 10 * unit) % step);
      for (let x = off; x < w; x += step)
        ctx.fillRect(x, 0, Math.max(1, Math.round(unit)), h);
      for (let y = off; y < h; y += step)
        ctx.fillRect(0, y, w, Math.max(1, Math.round(unit)));
    } else if (pattern === "stripes") {
      const step = 24 * unit;
      const off = (t * 16 * unit) % step;
      ctx.beginPath();
      for (let x = -h + off; x < w; x += step) {
        ctx.moveTo(x, h);
        ctx.lineTo(x + h, 0);
        ctx.lineTo(x + h + step / 3, 0);
        ctx.lineTo(x + step / 3, h);
      }
      ctx.fill();
    } else if (pattern === "radial") {
      if (pixel) drawRadial(ctx, paint, key, w, h);
      else drawRadialSmooth(ctx, paint, key, w, h);
    }
  };

/** Smooth styles: the same light-centre fade as a real canvas gradient. */
const drawRadialSmooth = (
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  key: PaletteKey,
  w: number,
  h: number,
) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, h * 0.6);
  g.addColorStop(0, paint(key, 1));
  g.addColorStop(0.5, paint(key, 0));
  g.addColorStop(1, paint(key, -1));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
};

/**
 * Light centre fading to the dark edge, dithered between the steps of ONE ramp.
 * A canvas gradient would pass through mid colors that snap to other ramps.
 */
const drawRadial = (
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  key: PaletteKey,
  w: number,
  h: number,
) => {
  const steps = [paint(key, 1), paint(key, 0), paint(key, -1)].map(parseColor);
  const img = ctx.createImageData(w, h);
  const r = h * 0.6;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // 0 at the centre, steps.length - 1 at radius r.
      const pos =
        Math.min(1, Math.hypot(x - w / 2, y - h / 2) / r) * (steps.length - 1);
      const lo = Math.floor(pos);
      const pick =
        pos - lo > (BAYER4[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? lo + 1 : lo;
      const [cr, cg, cb] = steps[Math.min(pick, steps.length - 1)];
      const i = (y * w + x) * 4;
      img.data[i] = cr;
      img.data[i + 1] = cg;
      img.data[i + 2] = cb;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
};
