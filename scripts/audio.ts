/**
 * npm run audio <slug> [--force] [-- --style <name>]
 *
 * Generates the audio of a video with ElevenLabs (SPEC §1.4, §12 audio):
 *   - VO: one clip per scene with word timestamps (eleven_multilingual_v2;
 *     previous/next narration is sent for continuity). Trimmed to the speech,
 *     normalized to VO_LUFS.
 *   - SFX: one per unique storyboard prompt + the style's `sfx.flavor`.
 *     Leading silence cut so the hit lands on its word; peak-normalized.
 *   - Music: the storyboard prompt or the style default, instrumental, as long
 *     as the video (Music API, paid plans). On a free plan: a seamless 30 s
 *     sound-generation loop, looped in playback. Normalized to MUSIC_LUFS; the
 *     mix ducks it under the voice.
 *
 * Incremental: an existing clip is kept while its inputs still match the
 * storyboard (see audio.ts). --force regenerates everything.
 * --style makes the SFX and music for another installed style (the storyboard
 * file is not changed). Clips of every installed style are kept side by side,
 * so switching `style` back and forth needs no regeneration.
 * Writes projects/<slug>/audio/audio.json and removes files no longer listed.
 * Stems leave headroom; `npm run render` masters the mix to -14 LUFS.
 */
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  findMusic,
  findSfx,
  freshVo,
  musicPrompt,
  narrationText,
  resolveVoiceId,
  VO_MODEL,
} from "../remotion/src/audio";
import type {
  AudioManifest,
  MusicClip,
  SfxClip,
  VoClip,
} from "../remotion/src/schema/audio";
import { buildTimeline } from "../remotion/src/timing";
import { alignmentToWords, shiftWords } from "./lib/alignment";
import * as eleven from "./lib/elevenlabs";
import {
  durationMs,
  normalizeLoudness,
  prepareSfx,
  tmpFile,
} from "./lib/ffmpeg";
import {
  audioDir,
  audioManifestPath,
  loadAudio,
  loadStoryboard,
  loadStoryboardAs,
  loadStyles,
  parseCli,
} from "./lib/project";
import { loadEnv } from "./lib/remotion";
import { validateAll } from "./validate";

// Stem levels: headroom so voice + SFX + music never clip before mastering.
const VO_LUFS = -20;
const VO_TP = -5;
const MUSIC_LUFS = -20;
const MUSIC_TP = -5;
const SFX_PEAK_DB = -10;
const SFX_MAX_S = 2;
const SFX_FADE_S = 0.25;
// Keep a little air around the speech when trimming a VO clip.
const VO_LEAD_MS = 40;
const VO_TAIL_MS = 150;
const MUSIC_MIN_MS = 10_000;
const MUSIC_MAX_MS = 120_000;
/** Fallback loop length (sound-generation maximum). */
const MUSIC_LOOP_S = 30;

const hash = (...parts: (string | number)[]) =>
  createHash("sha1").update(parts.join("\u0000")).digest("hex").slice(0, 10);

loadEnv();
const cli = parseCli(process.argv.slice(2));
const [slug] = cli.pos;
const force = cli.has("force");
if (!slug) {
  console.error("usage: npm run audio <slug> [--force] [-- --style <name>]");
  process.exit(2);
}

const report = await validateAll([slug]);
if (report.errors.length) {
  for (const e of report.errors) console.error(`✗ ${e}`);
  process.exit(1);
}

const sb = loadStoryboardAs(slug, cli.str("style"));
const styles = loadStyles();
const tokens = styles[sb.style];
const voiceId = resolveVoiceId(sb, tokens);
const dir = audioDir(slug);
fs.mkdirSync(path.join(dir, "vo"), { recursive: true });
fs.mkdirSync(path.join(dir, "sfx"), { recursive: true });
const previous: AudioManifest = loadAudio(slug) ?? {
  vo: [],
  sfx: [],
  music: null,
  musicAlt: [],
};
const exists = (file: string) => fs.existsSync(path.join(dir, "..", file));
const rel = (abs: string) => path.relative(path.join(dir, ".."), abs);

// Saved after every generated clip: a failure later never loses paid work.
const manifest: AudioManifest = structuredClone(previous);
const save = () =>
  fs.writeFileSync(
    audioManifestPath(slug),
    JSON.stringify(manifest, null, 2) + "\n",
  );
const upsertVo = (clip: VoClip) => {
  manifest.vo = [...manifest.vo.filter((c) => c.id !== clip.id), clip];
  save();
};
const upsertSfx = (clip: SfxClip) => {
  manifest.sfx = [
    ...manifest.sfx.filter(
      (c) => c.prompt !== clip.prompt || c.flavor !== clip.flavor,
    ),
    clip,
  ];
  save();
};

// --- VO --------------------------------------------------------------------
const keep = force ? new Map<string, VoClip>() : freshVo(sb, previous, tokens);
const texts = sb.scenes.map((s) => narrationText(s.narration));
const vo: VoClip[] = [];
for (const [i, scene] of sb.scenes.entries()) {
  const kept = keep.get(scene.id);
  if (kept && exists(kept.file)) {
    vo.push(kept);
    continue;
  }
  const text = texts[i];
  process.stdout.write(`vo ${scene.id}: "${text}" … `);
  const res = await eleven.tts({
    text,
    voiceId,
    speed: sb.voice.speed,
    previousText: texts.slice(0, i).join(" "),
    nextText: texts.slice(i + 1).join(" "),
  });
  const words = alignmentToWords(text, res.alignment);
  const raw = tmpFile("mp3");
  fs.writeFileSync(raw, res.audio);
  const startMs = Math.max(0, words[0].startMs - VO_LEAD_MS);
  const endMs = Math.min(durationMs(raw), words.at(-1)!.endMs + VO_TAIL_MS);
  const out = path.join(
    dir,
    "vo",
    `${scene.id}.${hash(text, voiceId, VO_MODEL, sb.voice.speed)}.mp3`,
  );
  normalizeLoudness(raw, out, {
    I: VO_LUFS,
    TP: VO_TP,
    startS: startMs / 1000,
    endS: endMs / 1000,
  });
  const clip: VoClip = {
    id: scene.id,
    text,
    voiceId,
    model: VO_MODEL,
    speed: sb.voice.speed,
    file: rel(out),
    durationMs: durationMs(out),
    words: shiftWords(words, startMs),
  };
  vo.push(clip);
  upsertVo(clip);
  console.log(`${(clip.durationMs / 1000).toFixed(2)}s`);
}

// --- SFX -------------------------------------------------------------------
const flavor = tokens.sfx.flavor;
const prompts = [
  ...new Set(sb.scenes.flatMap((s) => s.sfx.map((x) => x.prompt))),
];
const sfx: SfxClip[] = [];
for (const prompt of prompts) {
  const kept = force ? undefined : findSfx(previous, prompt, flavor);
  if (kept && exists(kept.file)) {
    sfx.push(kept);
    continue;
  }
  // Content-addressed: a processed file from an interrupted run is reused.
  const out = path.join(dir, "sfx", `${hash(prompt, flavor)}.mp3`);
  if (force || !fs.existsSync(out)) {
    process.stdout.write(`sfx "${prompt}, ${flavor}" … `);
    const raw = tmpFile("mp3");
    fs.writeFileSync(
      raw,
      await eleven.soundEffect({ text: `${prompt}, ${flavor}` }),
    );
    prepareSfx(raw, out, {
      peakDb: SFX_PEAK_DB,
      maxS: SFX_MAX_S,
      fadeS: SFX_FADE_S,
    });
  } else process.stdout.write(`sfx "${prompt}" (reused file) … `);
  const clip: SfxClip = {
    prompt,
    flavor,
    file: rel(out),
    durationMs: durationMs(out),
  };
  sfx.push(clip);
  upsertSfx(clip);
  console.log(`${(clip.durationMs / 1000).toFixed(2)}s`);
}

// --- Music -----------------------------------------------------------------
const timeline = buildTimeline(sb, new Map(vo.map((c) => [c.id, c])));
const videoMs = Math.round((timeline.durationInFrames / sb.fps) * 1000);
const prompt = musicPrompt(sb, tokens);
let music: MusicClip | null = findMusic(previous, prompt) ?? null;
const outgrown = music?.source === "music" && music.durationMs < videoMs; // a loop is meant to be shorter
if (
  force ||
  !music ||
  music.prompt !== prompt ||
  !exists(music.file) ||
  outgrown
) {
  const lengthMs = Math.min(
    MUSIC_MAX_MS,
    Math.max(MUSIC_MIN_MS, Math.ceil((videoMs + 2000) / 1000) * 1000),
  );
  const raw = tmpFile("mp3");
  let source: MusicClip["source"] = "music";
  try {
    process.stdout.write(`music "${prompt}" ${lengthMs / 1000}s … `);
    fs.writeFileSync(raw, await eleven.music({ prompt, lengthMs }));
  } catch (err) {
    if (
      !(
        err instanceof eleven.ElevenLabsError &&
        err.code === "paid_plan_required"
      )
    )
      throw err;
    // Free plan: no Music API. A seamless sound-generation loop works on every plan.
    source = "loop";
    process.stdout.write(
      `Music API needs a paid plan; ${MUSIC_LOOP_S}s loop instead … `,
    );
    fs.writeFileSync(
      raw,
      await eleven.soundEffect({
        text: prompt,
        durationSeconds: MUSIC_LOOP_S,
        loop: true,
        promptInfluence: 0.6,
      }),
    );
  }
  const out = path.join(dir, `music.${hash(prompt, source, lengthMs)}.mp3`);
  normalizeLoudness(raw, out, { I: MUSIC_LUFS, TP: MUSIC_TP });
  music = { prompt, source, file: rel(out), durationMs: durationMs(out) };
  console.log(`${(music.durationMs / 1000).toFixed(1)}s`);
}

// --- Final manifest, remove unreferenced files ------------------------------
// Kept besides this run's clips: SFX of the current prompts in another
// installed style's flavor, and music made from another installed style's
// default prompt (only reachable while the storyboard has no own prompt).
// `music` = the track of the style named in the file; the others go to musicAlt.
const fileSb = loadStoryboard(slug);
const ownPrompt = musicPrompt(fileSb, styles[fileSb.style]);
const styleFlavors = new Set(Object.values(styles).map((t) => t.sfx.flavor));
const stylePrompts = new Set(
  sb.music.prompt === null
    ? Object.values(styles).map((t) => t.music.defaultPrompt)
    : [ownPrompt],
);
const keptSfx = previous.sfx.filter(
  (c) =>
    c.flavor !== flavor &&
    styleFlavors.has(c.flavor) &&
    prompts.includes(c.prompt) &&
    exists(c.file),
);
const tracks = [
  ...(music ? [music] : []),
  ...(previous.music ? [previous.music] : []),
  ...previous.musicAlt,
].filter(
  (c, i, all) =>
    stylePrompts.has(c.prompt) &&
    exists(c.file) &&
    all.findIndex((d) => d.prompt === c.prompt) === i,
);
manifest.vo = vo;
manifest.sfx = [...sfx, ...keptSfx];
manifest.music = tracks.find((c) => c.prompt === ownPrompt) ?? null;
manifest.musicAlt = tracks.filter((c) => c.prompt !== ownPrompt);
save();
const used = new Set(
  [
    ...manifest.vo,
    ...manifest.sfx,
    ...(manifest.music ? [manifest.music] : []),
    ...manifest.musicAlt,
  ].map((c) => path.join(dir, "..", c.file)),
);
for (const sub of ["vo", "sfx", "."]) {
  const d = path.join(dir, sub);
  for (const f of fs.readdirSync(d)) {
    const abs = path.join(d, f);
    if (f.endsWith(".mp3") && !used.has(abs)) fs.rmSync(abs);
  }
}

console.log(`\n✓ projects/${slug}/audio/audio.json`);
for (const t of timeline.scenes)
  console.log(
    `  ${t.id}  ${(t.durationInFrames / sb.fps).toFixed(2)}s  ${t.words.length} words`,
  );
console.log(
  `  total ${(videoMs / 1000).toFixed(1)}s, ${sfx.length} sfx, music ${music ? "✓" : "—"}`,
);
