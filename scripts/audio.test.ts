import assert from "node:assert/strict";
import { test } from "node:test";
import {
  audioStatus,
  duckGain,
  findMusic,
  freshVo,
  narrationText,
} from "../remotion/src/audio";
import type { VoClip } from "../remotion/src/schema/audio";
import type { Tokens } from "../remotion/src/schema/tokens";
import { buildTimeline, wordFrame } from "../remotion/src/timing";
import { alignmentToWords, shiftWords } from "./lib/alignment";
import type { Alignment } from "./lib/elevenlabs";

/** Fake alignment: every character 50 ms, spaces included. */
const align = (text: string): Alignment => ({
  characters: [...text],
  character_start_times_seconds: [...text].map((_, i) => i * 0.05),
  character_end_times_seconds: [...text].map((_, i) => (i + 1) * 0.05),
});

test("alignmentToWords: one entry per word, punctuation ignored for the end", () => {
  const words = alignmentToWords("Gross? Genius.", align("Gross? Genius."));
  assert.deepEqual(words, [
    { text: "Gross?", startMs: 0, endMs: 250 },
    { text: "Genius.", startMs: 350, endMs: 650 },
  ]);
});

test("alignmentToWords: rejects a mismatched alignment", () => {
  assert.throws(
    () => alignmentToWords("two words", align("two  words!")),
    /does not match/,
  );
});

test("shiftWords never goes below 0", () => {
  assert.deepEqual(shiftWords([{ text: "a", startMs: 30, endMs: 90 }], 40), [
    { text: "a", startMs: 0, endMs: 50 },
  ]);
});

const tokens = { voice: { defaultVoiceId: "V" } } as Tokens;
const sb = {
  fps: 30,
  voice: { voiceId: "", speed: 1 },
  scenes: [
    { id: "a", narration: "One two three." },
    { id: "b", narration: "Four  five." },
  ],
} as Parameters<typeof buildTimeline>[0];
const clip = (id: string, text: string, words: [number, number][]): VoClip => ({
  id,
  text,
  voiceId: "V",
  model: "eleven_multilingual_v2",
  speed: 1,
  file: `audio/vo/${id}.mp3`,
  durationMs: words.at(-1)![1] + 100,
  words: words.map(([startMs, endMs], i) => ({
    text: text.split(" ")[i],
    startMs,
    endMs,
  })),
});
const audio = {
  vo: [
    clip("a", "One two three.", [
      [0, 300],
      [400, 700],
      [800, 1200],
    ]),
    clip("b", "Four five.", [
      [0, 400],
      [500, 900],
    ]),
  ],
  sfx: [],
  music: null,
  musicAlt: [],
};

test("freshVo: matches normalized narration, rejects changed text or speed", () => {
  assert.equal(narrationText(" Four  five. "), "Four five.");
  assert.deepEqual([...freshVo(sb, audio, tokens).keys()], ["a", "b"]);
  const edited = {
    ...sb,
    scenes: [{ ...sb.scenes[0], narration: "One two four." }, sb.scenes[1]],
  };
  assert.deepEqual([...freshVo(edited, audio, tokens).keys()], ["b"]);
  assert.equal(
    freshVo({ ...sb, voice: { voiceId: "", speed: 1.1 } }, audio, tokens).size,
    0,
  );
});

test("timeline from VO: every word frame within ±1 frame of its audio time", () => {
  const vo = freshVo(sb, audio, tokens);
  const tl = buildTimeline(sb, vo);
  for (const [i, t] of tl.scenes.entries()) {
    assert.ok(t.vo);
    const c = audio.vo[i];
    c.words.forEach((w, wi) => {
      const audioFrame = t.from + t.vo!.from + (w.startMs / 1000) * sb.fps;
      assert.ok(
        Math.abs(t.from + wordFrame(t, wi) - audioFrame) <= 1,
        `${t.id} word ${wi}`,
      );
    });
    // The scene is long enough for its whole clip.
    assert.ok(
      t.durationInFrames >=
        t.vo!.from + Math.ceil((c.durationMs / 1000) * sb.fps),
    );
  }
  assert.equal(tl.speech.length, 2);
});

test("duckGain: ducks during speech, ramps around it, 1 far away", () => {
  const speech: [number, number][] = [[100, 200]];
  assert.equal(duckGain(150, speech, 0.4), 0.4);
  assert.equal(duckGain(0, speech, 0.4), 1);
  assert.equal(duckGain(400, speech, 0.4), 1);
  const ramp = duckGain(98, speech, 0.4);
  assert.ok(ramp > 0.4 && ramp < 1);
});

test("findMusic / audioStatus: a track kept for another style counts as fresh", () => {
  const track = (prompt: string) => ({
    prompt,
    source: "loop" as const,
    file: `audio/${prompt}.mp3`,
    durationMs: 30_000,
  });
  const both = { ...audio, music: track("A"), musicAlt: [track("B")] };
  assert.equal(findMusic(both, "B")?.file, "audio/B.mp3");
  assert.equal(findMusic(both, "C"), undefined);
  const withPrompt = (p: string) =>
    ({
      ...tokens,
      music: { defaultPrompt: p },
      sfx: { flavor: "f" },
    }) as Tokens;
  const sbNoPrompt = {
    ...sb,
    scenes: sb.scenes.map((s) => ({ ...s, sfx: [] })),
    music: { prompt: null, volume: 0.2, duck: 0.5 },
  };
  assert.equal(
    audioStatus(sbNoPrompt, both, withPrompt("B")).musicStale,
    false,
  );
  assert.equal(audioStatus(sbNoPrompt, both, withPrompt("C")).musicStale, true);
});
