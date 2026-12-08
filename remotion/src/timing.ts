import type { Caption } from "@remotion/captions";
import type { Storyboard } from "./schema/storyboard";

/**
 * Scene timeline. SPEC §7: durations come from VO word timestamps.
 * Until the audio phase produces them, word times are ESTIMATED from the
 * narration (letters per word, punctuation pauses, voice.speed).
 */

export type WordTiming = { text: string; start: number; end: number };
export type SceneTiming = {
  id: string;
  from: number;
  durationInFrames: number;
  /** Scene-local frames. `words[i]` is what `atWord: i` points at. */
  words: WordTiming[];
};
export type Timeline = {
  scenes: SceneTiming[];
  durationInFrames: number;
  captions: Caption[];
};

// Estimate tuning (seconds at speed 1.0). Average English word ≈ 0.39s ≈ 155 wpm.
const WORD_BASE_S = 0.16;
const PER_LETTER_S = 0.05;
const COMMA_PAUSE_S = 0.12;
const STOP_PAUSE_S = 0.28;
const HEAD_PAD_S = 0.15;
const TAIL_PAD_S = 0.3;
const MIN_SCENE_S = 1.2;

export const splitWords = (narration: string) =>
  narration.trim().split(/\s+/).filter(Boolean);

const estimateWords = (narration: string, speed: number) => {
  let t = HEAD_PAD_S;
  return splitWords(narration).map((text) => {
    const letters = text.replace(/[^\p{L}\p{N}]/gu, "").length;
    const dur = (WORD_BASE_S + PER_LETTER_S * letters) / speed;
    const word = { text, start: t, end: t + dur };
    t += dur;
    if (/[.!?]$/.test(text)) t += STOP_PAUSE_S / speed;
    else if (/[,;:—-]$/.test(text)) t += COMMA_PAUSE_S / speed;
    return word;
  });
};

export const buildTimeline = (
  sb: Pick<Storyboard, "fps" | "voice" | "scenes">,
): Timeline => {
  const { fps } = sb;
  let from = 0;
  const captions: Caption[] = [];
  const scenes = sb.scenes.map((scene) => {
    const wordsS = estimateWords(scene.narration, sb.voice.speed);
    const lastEnd = wordsS.at(-1)?.end ?? 0;
    const durationInFrames = Math.ceil(
      Math.max(MIN_SCENE_S, lastEnd + TAIL_PAD_S) * fps,
    );
    const words = wordsS.map((w) => ({
      text: w.text,
      start: Math.round(w.start * fps),
      end: Math.round(w.end * fps),
    }));
    words.forEach((w, i) => {
      const startMs = ((from + w.start) / fps) * 1000;
      const endMs = ((from + w.end) / fps) * 1000;
      captions.push({
        text: (captions.length === 0 ? "" : " ") + w.text,
        startMs,
        endMs,
        timestampMs: (startMs + endMs) / 2,
        confidence: null,
        // Never let a caption page straddle a scene cut.
        pageBreakAfter: i === words.length - 1,
      });
    });
    const timing: SceneTiming = { id: scene.id, from, durationInFrames, words };
    from += durationInFrames;
    return timing;
  });
  return { scenes, durationInFrames: Math.max(1, from), captions };
};

/** Scene-local frame at which narration word `index` starts (clamped). */
export const wordFrame = (timing: SceneTiming, index: number) =>
  timing.words[Math.min(index, timing.words.length - 1)]?.start ?? 0;
