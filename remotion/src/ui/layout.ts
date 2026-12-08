import { measureText, type FontName } from "../style/fonts";

/**
 * Safe area for IG Reels / TikTok (SPEC §10): platform UI covers the bottom
 * ~20% and the right ~12%. Top/left margins keep text off the edges.
 * Frame fractions.
 */
export const SAFE = {
  left: 0.05,
  top: 0.07,
  right: 0.88,
  bottom: 0.8,
} as const;

/** Captions sit in this band at the bottom of the safe area; labels stay above it. */
export const CAPTION_BAND = 0.1;

export type Rect = { x: number; y: number; w: number; h: number };

export const safeRect = (width: number, height: number): Rect => ({
  x: SAFE.left * width,
  y: SAFE.top * height,
  w: (SAFE.right - SAFE.left) * width,
  h: (SAFE.bottom - SAFE.top) * height,
});

/** Where labels may go: the safe area minus the caption band. */
export const labelRect = (width: number, height: number): Rect => ({
  ...safeRect(width, height),
  h: (SAFE.bottom - CAPTION_BAND - SAFE.top) * height,
});

export const captionRect = (width: number, height: number): Rect => ({
  x: SAFE.left * width,
  y: (SAFE.bottom - CAPTION_BAND) * height,
  w: (SAFE.right - SAFE.left) * width,
  h: CAPTION_BAND * height,
});

export const textWidth = (text: string, font: FontName, size: number) =>
  measureText(text, font, size);

export const LABEL_PAD = 16;
export const LABEL_BORDER = 4;
export const LABEL_GAP = 12;
const LEADER_DX = 60;

export type LabelLayout = {
  box: Rect;
  anchor: [number, number];
  /** Point where the leader line meets the box. */
  joint: [number, number];
  /** True if the box had to be clamped or still overflows the safe area. */
  clamped: boolean;
  overflows: boolean;
};

/**
 * Places a 2-line label box next to its anchor (output pixels), inside the
 * safe area. Pure, so Node QA computes the same boxes as the render.
 */
export const layoutLabel = (opts: {
  anchor: [number, number];
  text: string;
  sub: string;
  side: "auto" | "left" | "right";
  dy: number;
  font: FontName;
  size: number;
  subSize: number;
  width: number;
  height: number;
}): LabelLayout => {
  const { anchor, width, height } = opts;
  const safe = labelRect(width, height);
  const inner = Math.max(
    textWidth(opts.text, opts.font, opts.size),
    opts.sub ? textWidth(opts.sub, opts.font, opts.subSize) : 0,
  );
  const w = inner + 2 * (LABEL_PAD + LABEL_BORDER);
  const h =
    opts.size +
    (opts.sub ? LABEL_GAP + opts.subSize : 0) +
    2 * (LABEL_PAD + LABEL_BORDER);

  const right =
    opts.side === "auto"
      ? anchor[0] < safe.x + safe.w / 2
      : opts.side === "right";
  const want = {
    x: right ? anchor[0] + LEADER_DX : anchor[0] - LEADER_DX - w,
    y: anchor[1] + opts.dy * height - h / 2,
  };
  const x = Math.min(Math.max(want.x, safe.x), safe.x + safe.w - w);
  const y = Math.min(Math.max(want.y, safe.y), safe.y + safe.h - h);
  const box = { x, y, w, h };
  const joint: [number, number] = [
    Math.min(Math.max(anchor[0], x), x + w),
    Math.min(Math.max(anchor[1], y), y + h),
  ];
  return {
    box,
    anchor,
    joint,
    clamped: x !== want.x || y !== want.y,
    overflows: w > safe.w || h > safe.h,
  };
};

export const rectsOverlap = (a: Rect, b: Rect) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Frames of the clean kit's label fade-in (Label.tsx). */
export const CLEAN_LABEL_IN = 10;

/**
 * Frames a label needs to be fully shown. pixel kit: pop-in + typewriter
 * (Label.tsx types 2 chars per frame, the sub line starts 2 frames after the
 * main line). clean kit: one eased fade-in.
 */
export const labelTypeFrames = (
  text: string,
  sub: string,
  kit: "pixel" | "clean" = "pixel",
) =>
  kit === "clean"
    ? CLEAN_LABEL_IN
    : Math.ceil(text.length / 2 + (sub ? 2 + sub.length / 2 : 0)) + 4;
