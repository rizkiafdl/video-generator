import type { AudioWord } from "../../remotion/src/schema/audio";
import { splitWords } from "../../remotion/src/timing";
import type { Alignment } from "./elevenlabs";

/**
 * ElevenLabs character timestamps → one entry per narration word, split the
 * same way as `splitWords` (so `atWord` indexes match). A word starts at its
 * first character and ends at its last letter/digit (trailing punctuation has
 * no sound and sometimes odd times).
 */
export const alignmentToWords = (text: string, a: Alignment): AudioWord[] => {
  const chars = a.characters.join("");
  if (chars !== text)
    throw new Error(
      `Alignment text does not match the narration:\n  sent: ${text}\n  got:  ${chars}`,
    );

  const words: AudioWord[] = [];
  let i = 0;
  while (i < a.characters.length) {
    if (/\s/.test(a.characters[i])) {
      i++;
      continue;
    }
    const start = i;
    let lastSounding = -1;
    while (i < a.characters.length && !/\s/.test(a.characters[i])) {
      if (/[\p{L}\p{N}]/u.test(a.characters[i])) lastSounding = i;
      i++;
    }
    const endIndex = lastSounding >= 0 ? lastSounding : i - 1;
    words.push({
      text: a.characters.slice(start, i).join(""),
      startMs: Math.round(a.character_start_times_seconds[start] * 1000),
      endMs: Math.round(a.character_end_times_seconds[endIndex] * 1000),
    });
  }

  const expected = splitWords(text).length;
  if (words.length !== expected)
    throw new Error(
      `Alignment has ${words.length} words, narration has ${expected}`,
    );
  return words;
};

/** Shift word times (after trimming the start of the clip). */
export const shiftWords = (words: AudioWord[], ms: number): AudioWord[] =>
  words.map((w) => ({
    ...w,
    startMs: Math.max(0, w.startMs - ms),
    endMs: Math.max(0, w.endMs - ms),
  }));
