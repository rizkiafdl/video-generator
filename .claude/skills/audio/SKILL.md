---
name: audio
description: Generate or refresh a Bitreel project's voice-over (with word timestamps), SFX and music bed with ElevenLabs, then check sync and loudness. Use after writing or editing a storyboard's narration, sfx, voice or music, when Studio shows the magenta audio badge, when render refuses because audio is stale, or when the user runs /audio <slug>.
---

# /audio `<slug>` `[--force]`

SPEC §12 (audio skill) and §13 Phase 2. Scene durations, label `atWord` frames, SFX
placement and captions all come from the VO word timestamps this step produces.

## 1. Generate

```bash
npm run audio <slug>          # only what is missing or stale
npm run audio <slug> --force  # regenerate everything (spends credits)
```

Needs `ELEVENLABS_API_KEY` in `.env`. A scoped key needs: Text to Speech, Sound Effects,
(Music, on a paid plan) and Voices read.

`scripts/audio.ts` validates the storyboard first, then writes to `projects/<slug>/audio/`:

| Output                      | From                                                                                         | Level                       |
| --------------------------- | -------------------------------------------------------------------------------------------- | --------------------------- |
| `vo/<sceneId>.<hash>.mp3`   | TTS `with-timestamps`, one clip per scene, `previous_text`/`next_text` for continuity        | −20 LUFS, −5 dBTP           |
| `sfx/<hash>.mp3`            | sound-generation, prompt + style `sfx.flavor`; content-addressed, shared across scenes       | −10 dBFS peak, ≤ 2 s, fade  |
| `music.<hash>.mp3`          | Music API, as long as the video; **free plan → 30 s seamless sound-generation loop**         | −20 LUFS, −5 dBTP           |
| `audio.json`                | manifest: every clip with the inputs it was made from + VO word timestamps (ms)              |                             |

- VO is trimmed to the speech (40 ms lead, 150 ms tail) and word times are shifted to match.
- The manifest is saved after every clip, so a later failure keeps what was already paid for.
- At the end it deletes unreferenced mp3 files and prints each scene's length.
- Commit `audio/` with the storyboard. It is an input to rendering, like the storyboard.

## 2. Freshness (why a re-run is cheap)

`remotion/src/audio.ts` decides what is fresh. Studio, validate, render and this script use
the same code.

- **VO** is fresh when text (`narrationText`), `voiceId`, `model` (`VO_MODEL`) and `speed` match.
  A stale scene falls back to estimated timing and plays silent.
- **SFX** is fresh when a clip with the same `prompt` + style `flavor` exists.
- **Music** is fresh when a track made from `musicPrompt(sb, tokens)` exists (storyboard
  `music.prompt`, else the style's `music.defaultPrompt`) in `music` or `musicAlt`.
- **Several styles.** `npm run audio <slug> -- --style <name>` makes the SFX and music of
  another installed style without editing the storyboard. `audio.json` keeps SFX for every
  installed style's `sfx.flavor` and the music of every installed style's default prompt
  (`music` = the file's style, `musicAlt` = the others), so `style` can switch back and
  forth with no regeneration. VO is shared (one clip per scene): styles should share
  `voice.defaultVoiceId`, or switching re-voices the project and changes its timing.

Studio shows a magenta badge (NO AUDIO YET / VO STALE / SFX MISSING / MUSIC STALE) until you
re-run. `npm run validate` warns. `npm run render` refuses incomplete audio.

## 3. What the user can tweak (storyboard, Studio props panel)

- `voice.voiceId` (`""` = style `voice.defaultVoiceId`), `voice.speed` 0.7–1.2 → regenerates VO.
- `sfx[].prompt`, `sfx[].atWord`, `sfx[].volume` (0–2). Only `prompt` needs a re-run.
- `music.prompt` (null = style default) → regenerates music. `music.volume`, `music.duck`
  (gain under speech, 0–1) are playback-only.

## 4. Mix and master

- Playback (`remotion/src/Soundtrack.tsx`, frame-driven): VO per scene, SFX at
  `scene.from + wordFrame(atWord)`, music looped with a 6-frame fade-in, 24-frame fade-out,
  and `duckGain()` ramps (4 frames in, 10 frames out) around each VO clip.
- `npm run render <slug>` renders video + a separate WAV mix, then two-pass `loudnorm` to
  **−14 LUFS integrated, −1.5 dBTP**, and muxes AAC 192k / 48 kHz.

## 5. Check (acceptance)

`npm run render <slug>` prints and writes `out/report.json`:

- `length` 30–60 s.
- `noClipping`: pre-master sample peak < −0.1 dBFS and final true peak ≤ −1 dBTP.
- `loudness`: −14 ± 1 LUFS.
- `sync`: every label and SFX frame within ±2 frames of its VO word's audio frame.

Then run `/visual-qa <slug>` (scene lengths changed, so label frames moved), and ask the user
to **listen**. You cannot hear the mix: say so in the report.

## Failure modes

- `402 paid_plan_required` on `/v1/music` → handled: falls back to a loop (`source: "loop"`).
- `Alignment text does not match the narration` or `Alignment has N words, narration has M` →
  TTS changed the text. Remove unusual symbols from the narration and re-run.
- Length out of range → edit narration, or `voice.speed`; do not pad scenes.
- 429 / 5xx → retried 3 times with backoff, then fails; re-run continues from the manifest.
