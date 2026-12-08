import { AudioManifestSchema, type AudioManifest } from "../schema/audio";

// Bundle-only: projects/<slug>/audio/audio.json, written by `npm run audio`.
// Regenerating audio hot-reloads Studio like a storyboard edit.
const ctx = import.meta.webpackContext("../../../projects", {
  recursive: true,
  regExp: /^\.\/[^/]+\/audio\/audio\.json$/,
});

/** slug → parsed manifest (null if the file is invalid; validate reports why). */
export const AUDIO: Record<string, AudioManifest | null> = Object.fromEntries(
  ctx.keys().map((key) => {
    const parsed = AudioManifestSchema.safeParse(ctx(key));
    return [key.split("/")[1], parsed.success ? parsed.data : null];
  }),
);
