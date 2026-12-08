/**
 * Minimal ElevenLabs REST client (three endpoints; no SDK needed).
 * Docs: https://elevenlabs.io/docs/api-reference — verified 2026-12 for
 *   POST /v1/text-to-speech/{voice_id}/with-timestamps
 *   POST /v1/sound-generation
 *   POST /v1/music
 */
import { VO_MODEL } from "../../remotion/src/audio";

const BASE = "https://api.elevenlabs.io";
const RETRIES = 3;

export type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};

const apiKey = () => {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key)
    throw new Error(
      "ELEVENLABS_API_KEY is not set. Copy .env.example to .env and add it.",
    );
  return key;
};

export class ElevenLabsError extends Error {
  constructor(
    readonly path: string,
    readonly status: number,
    readonly code: string | undefined,
    detail: string,
  ) {
    super(`ElevenLabs ${path} → ${status}: ${detail.slice(0, 500)}`);
  }
}

/** POST with retries on rate limits and server errors. */
const post = async (path: string, body: unknown): Promise<Response> => {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "xi-api-key": apiKey(), "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return res;
    const detail = await res.text();
    const retry = res.status === 429 || res.status >= 500;
    if (!retry || attempt >= RETRIES) {
      let code: string | undefined;
      try {
        code = (JSON.parse(detail) as { detail?: { code?: string } }).detail
          ?.code;
      } catch {
        // Not JSON; keep the raw detail in the message.
      }
      throw new ElevenLabsError(path, res.status, code, detail);
    }
    await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
};

/** Speech + character timestamps for the ORIGINAL text (`alignment`). */
export const tts = async (opts: {
  text: string;
  voiceId: string;
  speed: number;
  previousText?: string;
  nextText?: string;
}): Promise<{ audio: Buffer; alignment: Alignment }> => {
  const res = await post(
    `/v1/text-to-speech/${encodeURIComponent(opts.voiceId)}/with-timestamps?output_format=mp3_44100_128`,
    {
      text: opts.text,
      model_id: VO_MODEL,
      voice_settings: { speed: opts.speed },
      // Continuity across per-scene clips (same intonation as one long read).
      previous_text: opts.previousText || undefined,
      next_text: opts.nextText || undefined,
    },
  );
  const json = (await res.json()) as {
    audio_base64: string;
    alignment: Alignment | null;
  };
  if (!json.alignment)
    throw new Error(`ElevenLabs returned no alignment for "${opts.text}"`);
  return {
    audio: Buffer.from(json.audio_base64, "base64"),
    alignment: json.alignment,
  };
};

export const soundEffect = async (opts: {
  text: string;
  promptInfluence?: number;
  /** 0.5–30 s; null → the model picks a length. */
  durationSeconds?: number | null;
  /** Generate a sound that loops seamlessly. */
  loop?: boolean;
}): Promise<Buffer> => {
  const res = await post(`/v1/sound-generation?output_format=mp3_44100_128`, {
    text: opts.text,
    duration_seconds: opts.durationSeconds ?? null,
    prompt_influence: opts.promptInfluence ?? 0.5,
    loop: opts.loop ?? false,
  });
  return Buffer.from(await res.arrayBuffer());
};

export const music = async (opts: {
  prompt: string;
  lengthMs: number;
}): Promise<Buffer> => {
  const res = await post(`/v1/music?output_format=mp3_44100_128`, {
    prompt: opts.prompt,
    music_length_ms: opts.lengthMs,
    force_instrumental: true,
  });
  return Buffer.from(await res.arrayBuffer());
};
