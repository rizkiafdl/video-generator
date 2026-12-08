import type { CSSProperties } from "react";

/** Hard pixel outline around text (no blur), drawn with 8 offset shadows. */
export const pixelOutline = (
  color: string,
  px: number,
): CSSProperties["textShadow"] =>
  [
    [px, 0],
    [-px, 0],
    [0, px],
    [0, -px],
    [px, px],
    [-px, px],
    [px, -px],
    [-px, -px],
  ]
    .map(([x, y]) => `${x}px ${y}px 0 ${color}`)
    .join(", ");

export const applyCase = (text: string, mode: "upper" | "none") =>
  mode === "upper" ? text.toUpperCase() : text;
