import { z } from "zod";

/**
 * projects/<slug>/audio/audio.json — written by `npm run audio <slug>`, read by
 * the bundle (registry/audio.ts) and by Node scripts. Paths are relative to
 * projects/<slug>/. File names carry a content hash, so Studio never plays a
 * cached old version after regeneration.
 *
 * Each entry records the inputs it was made from. An entry whose inputs no
 * longer match the storyboard is STALE: the timeline ignores it (that scene
 * falls back to estimated timing, silent) and `npm run render` refuses to run.
 */

export const AudioWordSchema = z.object({
  text: z.string(),
  /** Relative to the start of the clip file. */
  startMs: z.number(),
  endMs: z.number(),
});
export type AudioWord = z.infer<typeof AudioWordSchema>;

/** One voice-over clip per scene (SPEC §7: durations come from these timestamps). */
export const VoClipSchema = z.object({
  id: z.string().describe("Scene id"),
  /** Narration exactly as sent to TTS (words joined by single spaces). */
  text: z.string(),
  voiceId: z.string(),
  model: z.string(),
  speed: z.number(),
  file: z.string(),
  durationMs: z.number(),
  words: z.array(AudioWordSchema),
});
export type VoClip = z.infer<typeof VoClipSchema>;

export const SfxClipSchema = z.object({
  /** Storyboard prompt; the style's `sfx.flavor` is appended when generating. */
  prompt: z.string(),
  flavor: z.string(),
  file: z.string(),
  durationMs: z.number(),
});
export type SfxClip = z.infer<typeof SfxClipSchema>;

export const MusicClipSchema = z.object({
  prompt: z.string(),
  /**
   * "music": ElevenLabs Music API, as long as the video (paid plans).
   * "loop": a seamless sound-generation loop (≤ 30 s, any plan), looped in playback.
   */
  source: z.enum(["music", "loop"]).default("music"),
  file: z.string(),
  durationMs: z.number(),
});
export type MusicClip = z.infer<typeof MusicClipSchema>;

/**
 * `sfx` holds one clip per (prompt, flavor): the storyboard's prompts in the
 * flavor of every installed style that `npm run audio` was run for, so the
 * video can switch styles without regenerating. `music` is the track for the
 * storyboard's own style; `musicAlt` keeps the tracks of other installed
 * styles (their default prompts). VO is shared by all styles (same voice).
 */
export const AudioManifestSchema = z.object({
  vo: z.array(VoClipSchema),
  sfx: z.array(SfxClipSchema),
  music: MusicClipSchema.nullable(),
  musicAlt: z.array(MusicClipSchema).default([]),
});
export type AudioManifest = z.infer<typeof AudioManifestSchema>;
