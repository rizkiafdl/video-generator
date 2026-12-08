import { loadFont as loadPressStart2P } from "@remotion/google-fonts/PressStart2P";

/**
 * Fonts a style may name in its tokens. `advance` is the glyph advance in em,
 * used to measure text without a DOM (label layout, safe-area QA in Node).
 * Press Start 2P is monospaced with a 1em advance.
 */
export const FONTS = {
  PressStart2P: {
    family: "Press Start TwoP",
    advance: 1,
    load: () =>
      loadPressStart2P("normal", { weights: ["400"], subsets: ["latin"] }),
  },
} as const;

export const FONT_NAMES = Object.keys(FONTS) as [FontName, ...FontName[]];
export type FontName = keyof typeof FONTS;

const loaded = new Set<FontName>();

/** Loads a font once. The google-fonts loader wraps itself in delayRender(). */
export const ensureFont = (name: FontName) => {
  if (loaded.has(name)) return;
  loaded.add(name);
  FONTS[name].load();
};
