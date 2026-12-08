import { Easing } from "remotion";
import {
  PALETTE_KEYS,
  type PaletteKey,
  type Tokens,
  type TokensOverride,
} from "../schema/tokens";

export type Rgb = [number, number, number];

/** Parses #rgb, #rrggbb, #rrggbbaa, rgb() and rgba(). Alpha is ignored. */
export const parseColor = (color: string): Rgb => {
  const c = color.trim();
  const hex = c.match(/^#([0-9a-f]{3,8})$/i)?.[1];
  if (hex) {
    const full =
      hex.length <= 4
        ? [...hex.slice(0, 3)].map((d) => d + d).join("")
        : hex.slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
  }
  const rgb = c.match(/^rgba?\(([^)]+)\)$/i)?.[1];
  if (rgb) {
    const [r, g, b] = rgb.split(/[\s,/]+/).map(Number);
    if ([r, g, b].every(Number.isFinite)) return [r, g, b];
  }
  throw new Error(`Unsupported color "${color}". Use #RRGGBB.`);
};

export const toHex = ([r, g, b]: Rgb) =>
  "#" +
  [r, g, b]
    .map((v) => Math.round(v).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Deep-merges a partial override into tokens. `undefined`/`null` leaves the base value. */
export const mergeTokens = (
  base: Tokens,
  override: TokensOverride | null | undefined,
): Tokens => {
  const merge = (a: unknown, b: unknown): unknown => {
    if (b === undefined || b === null) return a;
    if (isObject(a) && isObject(b)) {
      const out: Record<string, unknown> = { ...a };
      for (const [k, v] of Object.entries(b)) out[k] = merge(a[k], v);
      return out;
    }
    return b;
  };
  const merged = merge(base, override) as Tokens;
  // Normalize override colors (any CSS color from the Studio picker) to #RRGGBB.
  for (const k of PALETTE_KEYS)
    merged.palette[k] = toHex(parseColor(merged.palette[k]));
  merged.outline.color = toHex(parseColor(merged.outline.color));
  return merged;
};

// Ramp step sizes: each darker step moves 30% toward the outline color,
// each lighter step 22% toward white.
const DARK_STEP = 0.3;
const LIGHT_STEP = 0.22;

/**
 * Shading ramps (SPEC §6.1 `shading.steps`). Index 0 is darkest; the base color
 * sits at `baseIndex`. The closed palette = all ramp colors + the outline color.
 */
export const buildRamps = (tokens: Tokens) => {
  const steps = tokens.shading.steps;
  const baseIndex = Math.floor(steps / 2);
  const dark = parseColor(tokens.outline.color);
  const white: Rgb = [255, 255, 255];
  const ramps = {} as Record<PaletteKey, string[]>;
  for (const key of PALETTE_KEYS) {
    const base = parseColor(tokens.palette[key]);
    ramps[key] = Array.from({ length: steps }, (_, i) => {
      const offset = i - baseIndex;
      if (offset < 0) return toHex(mix(base, dark, -offset * DARK_STEP));
      if (offset > 0) return toHex(mix(base, white, offset * LIGHT_STEP));
      return toHex(base);
    });
  }
  return { ramps, baseIndex };
};

export const closedPalette = (tokens: Tokens): string[] => {
  const { ramps } = buildRamps(tokens);
  return [
    ...new Set([
      ...Object.values(ramps).flat(),
      toHex(parseColor(tokens.outline.color)),
    ]),
  ];
};

export type ResolvedStyle = ReturnType<typeof resolveStyle>;

export const resolveStyle = (tokens: Tokens) => {
  const { ramps, baseIndex } = buildRamps(tokens);
  /** Palette color by key. `level` −1 = one shade darker, +1 = one lighter (clamped). */
  const paint = (key: PaletteKey, level = 0) => {
    const ramp = ramps[key];
    return ramp[
      Math.max(0, Math.min(ramp.length - 1, baseIndex + Math.round(level)))
    ];
  };
  return {
    tokens,
    ramps,
    paint,
    palette: closedPalette(tokens),
    ease: EASES[tokens.camera.defaultEase],
  };
};

export const EASES = {
  linear: Easing.linear,
  easeInOutCubic: Easing.inOut(Easing.cubic),
  easeOutCubic: Easing.out(Easing.cubic),
  easeInOutQuad: Easing.inOut(Easing.quad),
  easeOutBack: Easing.out(Easing.back(1.4)),
} satisfies Record<Tokens["camera"]["defaultEase"], (t: number) => number>;
