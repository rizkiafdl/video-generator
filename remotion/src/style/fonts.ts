import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadPressStart2P } from "@remotion/google-fonts/PressStart2P";
import { FONT_METRICS } from "./font-metrics";

type FontDef = {
  family: string;
  /** CSS font-weight used for every text in this font. */
  weight: number;
  /** Fallback glyph advance in em (monospaced fonts: the exact advance). */
  advance: number;
  /** Per-glyph advances in em (proportional fonts), from `npm run font-metrics`. */
  widths?: Readonly<Record<string, number>>;
  load: () => void;
};

/**
 * Fonts a style may name in its tokens. Text is measured without a DOM (label
 * layout, safe-area QA in Node): monospaced fonts use `advance`, proportional
 * fonts the measured `widths` table (unknown glyphs fall back to `advance`).
 */
export const FONTS = {
  PressStart2P: {
    family: "Press Start TwoP",
    weight: 400,
    advance: 1,
    load: () =>
      loadPressStart2P("normal", { weights: ["400"], subsets: ["latin"] }),
  },
  // Weight must match the measured one in font-metrics.ts (`npm run font-metrics Inter 700`).
  Inter: {
    family: "Inter",
    weight: 700,
    advance: 0.75,
    widths: FONT_METRICS.Inter.widths,
    load: () => loadInter("normal", { weights: ["700"], subsets: ["latin"] }),
  },
} as const satisfies Record<string, FontDef>;

export const FONT_NAMES = Object.keys(FONTS) as [FontName, ...FontName[]];
export type FontName = keyof typeof FONTS;

/** Kerning and rounding make real text a little narrower than the glyph sum; never wider. */
const MEASURE_MARGIN = 1.02;

/** Width of `text` in px at `size`, without a DOM. */
export const measureText = (text: string, font: FontName, size: number) => {
  const f: FontDef = FONTS[font];
  if (!f.widths) return [...text].length * f.advance * size;
  let em = 0;
  for (const c of text) em += f.widths[c] ?? f.advance;
  return em * size * MEASURE_MARGIN;
};

const loaded = new Set<FontName>();

/** Loads a font once. The google-fonts loader wraps itself in delayRender(). */
export const ensureFont = (name: FontName) => {
  if (loaded.has(name)) return;
  loaded.add(name);
  FONTS[name].load();
};
