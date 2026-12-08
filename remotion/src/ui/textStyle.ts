import type { CSSProperties } from "react";
import { Easing, interpolate } from "remotion";
import type { Tokens } from "../schema/tokens";
import { parseColor } from "../style/resolve";

export type UiKit = Tokens["ui"]["kit"];

const EIGHT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
];

/** Hard pixel outline around text (no blur), drawn with 8 offset shadows. */
export const pixelOutline = (
  color: string,
  px: number,
): CSSProperties["textShadow"] =>
  EIGHT.map(([x, y]) => `${x * px}px ${y * px}px 0 ${color}`).join(", ");

/** `color` (#RRGGBB) with alpha, for soft shadows. */
export const withAlpha = (color: string, alpha: number) => {
  const [r, g, b] = parseColor(color);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

/**
 * Text outline in the style's UI kit. pixel: hard 8-way outline of `px`.
 * clean: a thinner, slightly blurred stroke plus a soft drop shadow.
 */
export const textOutline = (
  kit: UiKit,
  color: string,
  px: number,
): CSSProperties["textShadow"] => {
  if (kit === "pixel") return pixelOutline(color, px);
  const r = Math.max(2, Math.round(px * 0.5));
  return [
    ...EIGHT.map(([x, y]) => `${x * r}px ${y * r}px 1px ${color}`),
    `0 ${px}px ${px * 2.5}px ${withAlpha(color, 0.55)}`,
  ].join(", ");
};

/** Box shadow in the style's UI kit: pixel = hard offset block, clean = soft blur. */
export const boxShadow = (kit: UiKit, color: string, px: number) =>
  kit === "pixel"
    ? `${px}px ${px}px 0 ${color}`
    : `0 ${px}px ${px * 3}px ${withAlpha(color, 0.45)}`;

const CLEAN_FROM = 0.9;

/**
 * Pop-in of a UI element `local` frames after it appears.
 * pixel: stepped scale (`from` → `overshoot` → 1, two frames each), opaque.
 * clean: eased scale from 0.9 to 1 and a fade over `frames` (`from` is ignored).
 */
export const popIn = (
  kit: UiKit,
  local: number,
  opts: { from: number; overshoot: number; frames?: number },
) => {
  if (kit === "pixel")
    return {
      scale: local < 2 ? opts.from : local < 4 ? opts.overshoot : 1,
      opacity: 1,
    };
  const frames = opts.frames ?? 10;
  const k = interpolate(local, [0, frames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  return {
    scale: CLEAN_FROM + (1 - CLEAN_FROM) * k,
    opacity: Math.min(1, k * 1.6),
  };
};

export const applyCase = (text: string, mode: "upper" | "none") =>
  mode === "upper" ? text.toUpperCase() : text;
