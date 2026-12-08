/**
 * Storyboard rules from SPEC §1 and §12 (storyboard skill). Pure functions so
 * validate, `npm run storyboard` and the tests share them.
 *
 * `npm run validate` prints a broken rule as a warning (fixtures such as
 * template-gallery break them on purpose). `npm run storyboard <slug>` and
 * `npm run validate <slug> --strict` treat them as errors.
 */
import type { Storyboard } from "../../remotion/src/schema/storyboard";
import { splitWords, type Timeline } from "../../remotion/src/timing";

export const RULES = {
  /** Total narration words (~45 s at the default voice speed). */
  words: [90, 150] as [number, number],
  scenes: [6, 12] as [number, number],
  /** The first scene's narration must end by this time (hook in the first 2 s). */
  hookS: 2,
  lengthS: [30, 60] as [number, number],
  /** One idea per scene: more words than this is probably two ideas. */
  maxSceneWords: 22,
};

export type RuleStats = {
  words: number;
  scenes: number;
  hookEndS: number;
  lengthS: number;
};

export const storyboardStats = (sb: Storyboard, tl: Timeline): RuleStats => {
  const first = tl.scenes[0];
  const lastWord = first.words.at(-1);
  return {
    words: sb.scenes.reduce((n, s) => n + splitWords(s.narration).length, 0),
    scenes: sb.scenes.length,
    hookEndS: (first.from + (lastWord?.end ?? 0)) / sb.fps,
    lengthS: tl.durationInFrames / sb.fps,
  };
};

const outside = (v: number, [lo, hi]: [number, number]) => v < lo || v > hi;

/** Broken rules as messages (empty = all rules pass). */
export const checkRules = (
  sb: Storyboard,
  tl: Timeline,
  source: "VO" | "estimated",
): string[] => {
  const st = storyboardStats(sb, tl);
  const out: string[] = [];
  if (outside(st.words, RULES.words))
    out.push(
      `${st.words} narration words; need ${RULES.words[0]}–${RULES.words[1]}`,
    );
  if (outside(st.scenes, RULES.scenes))
    out.push(`${st.scenes} scenes; need ${RULES.scenes[0]}–${RULES.scenes[1]}`);
  if (st.hookEndS > RULES.hookS)
    out.push(
      `hook (${sb.scenes[0].id}) ends at ${st.hookEndS.toFixed(2)}s (${source}); must end by ${RULES.hookS}s — shorten it`,
    );
  if (outside(st.lengthS, RULES.lengthS))
    out.push(
      `length ${st.lengthS.toFixed(1)}s (${source}) is outside ${RULES.lengthS[0]}–${RULES.lengthS[1]}s`,
    );
  for (const s of sb.scenes) {
    const n = splitWords(s.narration).length;
    if (n > RULES.maxSceneWords)
      out.push(
        `${s.id}: ${n} words (max ${RULES.maxSceneWords}); one idea per scene — split it`,
      );
  }
  return out;
};
