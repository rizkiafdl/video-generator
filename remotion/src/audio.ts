import { interpolate } from "remotion";
import type { AudioManifest, MusicClip, SfxClip, VoClip } from "./schema/audio";
import type { Storyboard } from "./schema/storyboard";
import type { Tokens } from "./schema/tokens";
import { splitWords } from "./timing";

/**
 * Pure audio rules shared by the bundle (playback) and Node (generation,
 * validation, render checks). Keep generation and playback on the same
 * definitions of "fresh" so they can never disagree.
 */

/** TTS model: supports word-level timestamps and `voice_settings.speed`. */
export const VO_MODEL = "eleven_multilingual_v2";

/** Narration exactly as sent to TTS. `atWord` indexes these words. */
export const narrationText = (narration: string) =>
  splitWords(narration).join(" ");

export const resolveVoiceId = (sb: Pick<Storyboard, "voice">, tokens: Tokens) =>
  sb.voice.voiceId || tokens.voice.defaultVoiceId;

export const musicPrompt = (sb: Pick<Storyboard, "music">, tokens: Tokens) =>
  sb.music.prompt ?? tokens.music.defaultPrompt;

/** VO clips that match the storyboard's current narration, voice and speed. */
export const freshVo = (
  sb: Pick<Storyboard, "voice" | "scenes">,
  audio: AudioManifest | null | undefined,
  tokens: Tokens,
): Map<string, VoClip> => {
  const voiceId = resolveVoiceId(sb, tokens);
  const fresh = new Map<string, VoClip>();
  for (const scene of sb.scenes) {
    const clip = audio?.vo.find((c) => c.id === scene.id);
    if (
      clip &&
      clip.text === narrationText(scene.narration) &&
      clip.voiceId === voiceId &&
      clip.model === VO_MODEL &&
      clip.speed === sb.voice.speed
    )
      fresh.set(scene.id, clip);
  }
  return fresh;
};

export const findSfx = (
  audio: AudioManifest | null | undefined,
  prompt: string,
  flavor: string,
): SfxClip | undefined =>
  audio?.sfx.find((c) => c.prompt === prompt && c.flavor === flavor);

/** The music track made from `prompt` (current or kept for another style). */
export const findMusic = (
  audio: AudioManifest | null | undefined,
  prompt: string,
): MusicClip | undefined =>
  [...(audio?.music ? [audio.music] : []), ...(audio?.musicAlt ?? [])].find(
    (c) => c.prompt === prompt,
  );

export type AudioStatus = {
  /** audio.json exists (generation ran at least once). */
  generated: boolean;
  staleVo: string[];
  missingSfx: { sceneId: string; prompt: string }[];
  musicStale: boolean;
};

export const audioStatus = (
  sb: Pick<Storyboard, "voice" | "scenes" | "music">,
  audio: AudioManifest | null | undefined,
  tokens: Tokens,
): AudioStatus => {
  const fresh = freshVo(sb, audio, tokens);
  return {
    generated: Boolean(audio),
    staleVo: sb.scenes.filter((s) => !fresh.has(s.id)).map((s) => s.id),
    missingSfx: sb.scenes.flatMap((s) =>
      s.sfx
        .filter((x) => !findSfx(audio, x.prompt, tokens.sfx.flavor))
        .map((x) => ({ sceneId: s.id, prompt: x.prompt })),
    ),
    musicStale: !findMusic(audio, musicPrompt(sb, tokens)),
  };
};

export const isAudioComplete = (s: AudioStatus) =>
  s.generated &&
  s.staleVo.length === 0 &&
  s.missingSfx.length === 0 &&
  !s.musicStale;

// Ducking envelope (frames). Fast attack so the first word is never masked.
const DUCK_ATTACK = 4;
const DUCK_RELEASE = 10;

/**
 * Music gain at `frame`: `duck` while the voice speaks, 1 in gaps, with short
 * ramps. `speech` = absolute [startFrame, endFrame] intervals. Pure.
 */
export const duckGain = (
  frame: number,
  speech: readonly [number, number][],
  duck: number,
) => {
  let gain = 1;
  for (const [start, end] of speech) {
    const g = interpolate(
      frame,
      [start - DUCK_ATTACK, start, end, end + DUCK_RELEASE],
      [1, duck, duck, 1],
      { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
    );
    gain = Math.min(gain, g);
  }
  return gain;
};
