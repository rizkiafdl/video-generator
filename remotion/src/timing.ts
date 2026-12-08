import type { Caption } from "@remotion/captions";
import type { VoClip } from "./schema/audio";
import type { Storyboard } from "./schema/storyboard";

/**
 * Scene timeline. SPEC §7: durations come from VO word timestamps.
 * A scene with a fresh VO clip (see `freshVo` in audio.ts) uses the clip's
 * ElevenLabs timestamps. A scene without one falls back to an ESTIMATE from
 * the narration (letters per word, punctuation pauses, voice.speed) and is
 * silent — that is only for previewing before `npm run audio`.
 */

export type WordTiming = { text: string; start: number; end: number };
export type SceneTiming = {
  id: string;
  from: number;
  durationInFrames: number;
  /** Scene-local frames. `words[i]` is what `atWord: i` points at. */
  words: WordTiming[];
  /** VO clip and the scene-local frame it starts at; null = estimated, silent. */
  vo: { file: string; from: number } | null;
};
export type Timeline = {
  scenes: SceneTiming[];
  durationInFrames: number;
  captions: Caption[];
  /** Absolute [start, end] frames where the voice speaks (music ducking). */
  speech: [number, number][];
};

// Estimate tuning (seconds at speed 1.0). Least-squares fit to the ElevenLabs
// word timestamps of how-leeches-work (eleven_multilingual_v2, 79 words).
const WORD_BASE_S = 0.06;
const PER_LETTER_S = 0.049;
const COMMA_PAUSE_S = 0.35;
const STOP_PAUSE_S = 0.6;
const DIGIT_LETTERS = 4;
// Pads around the narration of each scene. Short: the format is fast-paced.
const HEAD_PAD_S = 0.12;
const TAIL_PAD_S = 0.22;
/** The last scene holds after its narration (outro headline + CTA). */
const OUTRO_TAIL_S = 1.4;
const MIN_SCENE_S = 1.2;

export const splitWords = (narration: string) =>
  narration.trim().split(/\s+/).filter(Boolean);

/** Seconds, relative to the start of the narration. */
const estimateWords = (narration: string, speed: number) => {
  let t = 0;
  return splitWords(narration).map((text) => {
    // Digits are read as words ("2004" → "two thousand four"): ~4 letters each.
    const letters =
      text.replace(/[^\p{L}]/gu, "").length +
      text.replace(/[^\p{N}]/gu, "").length * DIGIT_LETTERS;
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
  vo: ReadonlyMap<string, VoClip> = new Map(),
): Timeline => {
  const { fps } = sb;
  const head = Math.round(HEAD_PAD_S * fps);
  let from = 0;
  const captions: Caption[] = [];
  const speech: [number, number][] = [];

  const scenes = sb.scenes.map((scene, si) => {
    const clip = vo.get(scene.id);
    // Seconds relative to the narration start (= the clip start).
    const wordsS = clip
      ? clip.words.map((w) => ({
          text: w.text,
          start: w.startMs / 1000,
          end: w.endMs / 1000,
        }))
      : estimateWords(scene.narration, sb.voice.speed);
    const narrationEnd = Math.max(
      wordsS.at(-1)?.end ?? 0,
      clip ? clip.durationMs / 1000 : 0,
    );
    const tail = si === sb.scenes.length - 1 ? OUTRO_TAIL_S : TAIL_PAD_S;
    const durationInFrames = Math.ceil(
      Math.max(MIN_SCENE_S, HEAD_PAD_S + narrationEnd + tail) * fps,
    );
    // The clip starts on an integer frame, so a word lands within ±0.5 frame.
    const words = wordsS.map((w) => ({
      text: w.text,
      start: head + Math.round(w.start * fps),
      end: head + Math.round(w.end * fps),
    }));
    words.forEach((w, i) => {
      const startMs = ((from + w.start) / fps) * 1000;
      const endMs = ((from + Math.max(w.end, w.start + 1)) / fps) * 1000;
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
    if (clip && words.length > 0)
      speech.push([from + words[0].start, from + words.at(-1)!.end]);
    const timing: SceneTiming = {
      id: scene.id,
      from,
      durationInFrames,
      words,
      vo: clip ? { file: clip.file, from: head } : null,
    };
    from += durationInFrames;
    return timing;
  });
  return { scenes, durationInFrames: Math.max(1, from), captions, speech };
};

/** Scene-local frame at which narration word `index` starts (clamped). */
export const wordFrame = (timing: SceneTiming, index: number) =>
  timing.words[Math.min(index, timing.words.length - 1)]?.start ?? 0;
