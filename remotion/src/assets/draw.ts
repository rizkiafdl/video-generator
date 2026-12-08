import type { PaletteKey } from "../schema/tokens";
import type { AssetEnv } from "./defineAsset";

/**
 * Small drawing helpers for 2D assets. All pure: the same inputs draw the same
 * pixels (SPEC §4). Coordinates are reference pixels (frame = 270 wide).
 */

export type Pt = { x: number; y: number };
export type TubePt = Pt & { r: number };

export const disc = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.5, r), 0, Math.PI * 2);
  ctx.fill();
};

const dist = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);

/** Point at fraction `u` (0–1) of a polyline's length, with its unit direction. */
export const pointAt = (
  path: Pt[],
  u: number,
): Pt & { dx: number; dy: number } => {
  const lens = path.slice(1).map((p, i) => dist(path[i], p));
  const total = lens.reduce((a, b) => a + b, 0);
  let d = Math.min(Math.max(u, 0), 1) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(d / lens[i], 1) : 0;
      const a = path[i];
      const b = path[i + 1];
      return {
        x: a.x + (b.x - a.x) * k,
        y: a.y + (b.y - a.y) * k,
        dx: lens[i] ? (b.x - a.x) / lens[i] : 1,
        dy: lens[i] ? (b.y - a.y) / lens[i] : 0,
      };
    }
    d -= lens[i];
  }
  return { ...path[0], dx: 1, dy: 0 };
};

export const pathLength = (path: Pt[]) =>
  path.slice(1).reduce((sum, p, i) => sum + dist(path[i], p), 0);

/** Points along a polyline at most `spacing` apart (dense enough for a solid tube). */
export const resampleBy = (path: Pt[], spacing: number) =>
  resample(path, Math.max(1, Math.ceil(pathLength(path) / spacing)));

/** `n + 1` evenly spaced points along a polyline. */
export const resample = (path: Pt[], n: number) =>
  Array.from({ length: n + 1 }, (_, i) => pointAt(path, i / n));

/**
 * A round tube (limb, worm, cable) from discs along `pts`, lit from the top:
 * dark underside, base body, light top highlight (the quantizer dithers it).
 */
export const tube = (
  ctx: CanvasRenderingContext2D,
  pts: TubePt[],
  paint: AssetEnv["paint"],
  key: PaletteKey,
  highlight = true,
) => {
  for (const q of pts) disc(ctx, q.x, q.y + q.r * 0.2, q.r, paint(key, -1));
  for (const q of pts)
    disc(ctx, q.x, q.y - q.r * 0.05, q.r * 0.86, paint(key, 0));
  if (highlight)
    for (const q of pts)
      disc(ctx, q.x, q.y - q.r * 0.45, q.r * 0.32, paint(key, 1));
};

/**
 * Pixel spark burst: `n` short rays around (x, y). `step` is an integer that
 * changes the ray angles (pass a stepped time for a flicker).
 */
export const sparks = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  n: number,
  step: number,
  color: string,
  width = 1.5,
) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + step * 0.9 + (i % 2) * 0.35;
    const r0 = r * (0.55 + 0.15 * ((i + step) % 3));
    const r1 = r * (1 + 0.25 * ((i * 7 + step) % 2));
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.stroke();
  }
};

/**
 * Impact envelope for a hit at `hitAt` seconds: 0 before, jumps to 1, then
 * decays over `decay` seconds. `hitAt < 0` = no hit.
 */
export const impact = (t: number, hitAt: number, decay = 0.5) =>
  hitAt < 0 || t < hitAt ? 0 : Math.exp(-(t - hitAt) / decay);
