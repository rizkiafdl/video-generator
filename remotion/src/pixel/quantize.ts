import { parseColor, type Rgb } from "../style/resolve";

/**
 * Pixel-art post-process for low-res 2D layers:
 * 1. snap every pixel to the closed palette (optional 4×4 Bayer dither),
 * 2. make alpha binary,
 * 3. grow an outline of `outline.width` art pixels around opaque shapes.
 * Pure function of the input pixels, so it is frame-driven (SPEC §4).
 */

export type Lut = { lut: Uint8Array; colors: Rgb[] };

const lutCache = new Map<string, Lut>();

/** 32×32×32 lookup table: 5-bit RGB → index of the nearest palette color. */
export const buildLut = (palette: readonly string[]): Lut => {
  const key = palette.join(",");
  const cached = lutCache.get(key);
  if (cached) return cached;
  const colors = palette.map(parseColor);
  const lut = new Uint8Array(32 * 32 * 32);
  for (let r = 0; r < 32; r++)
    for (let g = 0; g < 32; g++)
      for (let b = 0; b < 32; b++) {
        const pr = r * 8 + 4;
        const pg = g * 8 + 4;
        const pb = b * 8 + 4;
        let best = 0;
        let bestD = Infinity;
        for (let i = 0; i < colors.length; i++) {
          const [cr, cg, cb] = colors[i];
          // Weighted RGB distance, close enough to perceptual for small palettes.
          const d =
            2 * (pr - cr) ** 2 + 4 * (pg - cg) ** 2 + 3 * (pb - cb) ** 2;
          if (d < bestD) {
            bestD = d;
            best = i;
          }
        }
        lut[(r << 10) | (g << 5) | b] = best;
      }
  const out = { lut, colors };
  lutCache.set(key, out);
  return out;
};

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const DITHER_SPREAD = 16;

const clamp255 = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);

export const postprocess = (
  img: ImageData,
  { lut, colors }: Lut,
  opts: { dither: boolean; outline: { width: number; color: string } | null },
) => {
  const { data, width: w, height: h } = img;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      const bayer = BAYER4[(y & 3) * 4 + (x & 3)];
      // Dithered alpha turns soft edges and alpha gradients into pixel patterns.
      const alphaCut = opts.dither ? ((bayer + 0.5) / 16) * 255 : 128;
      if (data[p + 3] < alphaCut) {
        data[p + 3] = 0;
        continue;
      }
      const bias = opts.dither ? (bayer / 16 - 0.5) * DITHER_SPREAD : 0;
      const r = clamp255(data[p] + bias) >> 3;
      const g = clamp255(data[p + 1] + bias) >> 3;
      const b = clamp255(data[p + 2] + bias) >> 3;
      const c = colors[lut[(r << 10) | (g << 5) | b]];
      data[p] = c[0];
      data[p + 1] = c[1];
      data[p + 2] = c[2];
      data[p + 3] = 255;
    }

  if (!opts.outline || opts.outline.width <= 0) return;
  const [or, og, ob] = parseColor(opts.outline.color);
  for (let pass = 0; pass < opts.outline.width; pass++) {
    const opaque = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) opaque[i] = data[i * 4 + 3] === 255 ? 1 : 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (opaque[i]) continue;
        const touches =
          (x > 0 && opaque[i - 1]) ||
          (x < w - 1 && opaque[i + 1]) ||
          (y > 0 && opaque[i - w]) ||
          (y < h - 1 && opaque[i + w]);
        if (!touches) continue;
        const p = i * 4;
        data[p] = or;
        data[p + 1] = og;
        data[p + 2] = ob;
        data[p + 3] = 255;
      }
  }
};
