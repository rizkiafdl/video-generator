# Bitreel — project rules

Idea → researched, voiced, 30–60s 1080×1920 science short. Full spec: `SPEC.md` (read it before any phase work).
Build phase by phase (SPEC §13). After each phase: run its acceptance checks, report, wait for the user's "go".

## Frame-driven rule (SPEC §4) — never break this

Every pixel of frame N is a **pure function of N** and the inputs. Remotion renders frames out of order, in parallel, and Studio scrubbing jumps.

- ❌ Banned under `remotion/src/`: `useFrame()` (R3F), `requestAnimationFrame`, `+=` accumulators across frames, `Date.now()`, `performance.now()`, unseeded `Math.random()`, self-playing timelines, `@react-three/rapier`.
- ✅ Use `useCurrentFrame()` + `interpolate()` / `spring()`; `random(seed)` from `remotion`.
- Adapters live in `remotion/src/three/adapters/`:
  - GSAP: build paused, `tl.seek(frame / fps)`
  - glTF `AnimationMixer`: `mixer.setTime(frame / fps)`
  - Shaders: `uTime = frame / fps`
  - Particles/noise: seeded PRNG keyed by frame + particle id
  - Rapier: bake offline to `projects/<slug>/physics/<sceneId>.json`, play back by frame
  - Theatre.js: `sequence.position = frame / fps`; `@theatre/studio` loaded in dev only
  - OrbitControls: dev only, never in render
- Wrap every async load (models, textures, fonts) in `delayRender()` / `continueRender()`.
- If a library cannot be made frame-driven, say so and propose an alternative. Do not work around the rule.

Enforced by `npm run check:frame` (grep gate, runs in CI) and ESLint rules in `eslint.config.mjs`.

## Commands

| Command                              | What                                                                                                                                                      |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run setup`                      | First run after clone: `npm ci`, Remotion Chrome, Playwright Chromium, doctor                                                                             |
| `npm run doctor`                     | Check node, ffmpeg, `.env`                                                                                                                                |
| `npm run studio`                     | Remotion Studio (the user's controller)                                                                                                                   |
| `npm run audio <slug> [--force]`     | ElevenLabs VO (word timestamps), SFX, music → `projects/<slug>/audio/`. Only missing/stale parts.                                                         |
| `npm run render [slug]`              | Validate, render, master to −14 LUFS, check length/clipping/loudness/sync → `out/final.mp4`, `thumb.png`, `report.json` (no slug → `out/placeholder.mp4`) |
| `npm run new "<idea>"`               | Create `projects/<slug>/research.md` from the research template (`-- --slug x` to pick the slug)                                                          |
| `npm run storyboard <slug>`          | Strict validate (research + §12 rules are errors), then write the generated `script.md` (script, cue table, facts used)                                   |
| `npm run validate [slug] [--strict]` | zod-validate every style's tokens, the manifest, every storyboard, research.md; label layout + §12 rule warnings (`--strict`: errors)                     |
| `npm run qa <slug> [sceneId]`        | Key-frame stills, contact sheets and automatic checks → `projects/<slug>/qa/` (used by `/visual-qa`)                                                      |
| `npm run check`                      | Frame guard + eslint + tsc + tests + validate. Run before every commit.                                                                                   |

## Conventions

- Remotion entry: `remotion/src/index.ts`. `remotion.config.ts` applies to the CLI only; Node scripts mirror its options in `scripts/lib/remotion.ts` (e.g. `gl: "angle"`). Keep both in sync.
- `storyboard.json` is the single source of truth per video (SPEC §7). Durations come from VO word timestamps, never hard-coded.
- Anything the user may tweak is a zod-typed Remotion input prop or a style token, not a constant.
- Search `assets/manifest.json` before creating an asset; register every new asset.
- Pin exact versions. Verify library APIs against current docs before use.
- Secrets only in `.env` (gitignored). Update `.env.example` when adding a variable.
- Facts must be sourced; cut anything unverifiable. Original art only.
- Official Remotion agent skills are vendored in `.claude/skills/remotion-*` (tracked in `skills-lock.json`; update with `npx skills update`). Project skills go next to them in `.claude/skills/<name>/`.

## How the pieces fit (Phase 1)

- **Discovery.** The bundle finds style packs, assets and projects with `import.meta.webpackContext` (`remotion/src/registry/`). Node scripts mirror it with `fs` (`scripts/lib/project.ts`). A new `styles/<name>/tokens.json`, `styles/**/assets/*.tsx` or `projects/<slug>/storyboard.json` needs no registration in code. Assets still go in `assets/manifest.json`.
- **Compositions.** `Root.tsx` registers one composition per valid project (id = slug) under the "projects" folder, plus `invalid-<dir>` for a storyboard that fails the schema (it shows the zod errors).
- **Studio edits persist.** `remotion.config.ts` sets the public dir to `projects/`. `StudioSync.tsx` writes edited props back to `projects/<slug>/storyboard.json` (debounced, via `writeStaticFile`). The file is written in normalized form (all defaults filled in). Studio's own "Can't save default props" notice is expected: the props come from JSON, not from `Root.tsx`.
- **Schemas** live in `remotion/src/schema/`: `tokens.ts`, `storyboard.ts`, `templates.ts` (per-template `props`), `manifest.ts`. zod 4 notes: `.default()` does not parse its value, so defaults must be complete objects; do not use `.step()` (it enforces `multipleOf`).
- **Style.** `StyleProvider` merges `tokens.json` with the scene's `styleOverride`. `useStyle().paint(key, level)` is the only way to pick a color: palette keys, `level` −1/0/+1 steps through the key's ramp (`shading.steps`). No hex values in templates or assets.
- **Pixel pipeline.** Every 2D layer is a `PixelCanvas`: drawn at `1/pixelScale` in a 270-wide reference space (`unit`), snapped to the closed palette with Bayer dither and an outline pass, upscaled with `image-rendering: pixelated`. The 2D camera zoom is applied inside the canvas draw (`WorldCamera` context), never as a CSS transform: CSS scaling blends colors and mixes pixel sizes. For gradients, dither between the steps of one ramp (see `drawRadial` in `pixel/patterns.ts`); a canvas gradient snaps mid colors to other ramps.
- **Assets** are `defineAsset({ name, kind, schema, draw })` modules in `styles/<style>/assets/` or `styles/_shared/assets/`. Resolution order: the storyboard's style, then `_shared`. A missing asset renders a magenta box. In a storyboard, `assets` are objects (`{ name, x, y, scale, rotate, flip, props }`), not plain names.
- **Text** (labels, captions, titles, layer tags) is DOM text in the style font, on top of the world. Labels anchor to world points (`project()` maps them through the camera) and are laid out by the pure `layoutLabel()` in `ui/layout.ts`, which keeps them inside the safe area (right 12%, bottom 20%) and above the caption band. Node QA uses the same function.
- **Timing.** `buildTimeline(sb, freshVo)` in `remotion/src/timing.ts`. A scene with a fresh VO clip takes its word frames from the clip's timestamps; its length = head pad + clip + tail pad (longer tail on the last scene). A scene without fresh VO falls back to an ESTIMATE from the narration and plays silent. Label `atWord`, SFX and captions all use `wordFrame()`, so they follow the voice.
- **Templates** (`remotion/src/scenes/2d/`): titleHook, crossSection, zoomIn (+ SLOW-MO tag when `camera.slowmo`), labelCallout, exploded2d, particles, outro. All use `SceneShell` + `useSceneClock` (scene-local frame, slow-mo time `t`, camera). `projects/template-gallery` shows each one.

## Audio (Phase 2)

Details and failure modes: `.claude/skills/audio/SKILL.md`.

- **Files.** `npm run audio <slug>` writes `projects/<slug>/audio/`: `vo/<sceneId>.<hash>.mp3` (one TTS clip per scene, trimmed, −20 LUFS), `sfx/<hash>.mp3` (prompt + style `sfx.flavor`, −10 dBFS peak), `music.<hash>.mp3` (−20 LUFS) and `audio.json` (schema `remotion/src/schema/audio.ts`, word timestamps in ms). Commit them: they are render inputs. The bundle reads `audio.json` via `registry/audio.ts`; Node via `loadAudio()` in `scripts/lib/project.ts`.
- **Freshness.** Every manifest entry stores the inputs it was made from. `remotion/src/audio.ts` (`freshVo`, `audioStatus`) compares them with the storyboard. Studio shows a magenta badge for missing or stale audio, `validate` warns, `render` refuses. Re-running `npm run audio` only regenerates what is stale.
- **Voice.** `storyboard.voice.voiceId` (`""` = style `voice.defaultVoiceId` in `tokens.json`), `speed` 0.7–1.2, model `eleven_multilingual_v2` (`VO_MODEL`).
- **Playback** (`Soundtrack.tsx`, frame-driven): VO per scene in a `<Sequence>`, SFX at `wordFrame(atWord)`, music `<Audio loop>` with a volume computed from the frame: fades + `duckGain()` under speech (`music.duck`).
- **Master.** `render` renders a separate WAV mix (`separateAudioTo`), two-pass loudnorm to −14 LUFS / −1.5 dBTP, muxes AAC. `out/report.json` holds the acceptance checks (length 30–60 s, no clipping, loudness, sync ±2 frames).
- **Free ElevenLabs plan.** `/v1/music` returns 402 `paid_plan_required`. The script then makes a 30 s seamless loop with `/v1/sound-generation` (`loop: true`, `source: "loop"` in the manifest). On a paid plan, delete the music file or run with `--force` to get a full-length track.

## Research + storyboard (Phase 3)

Skills: `.claude/skills/research/`, `storyboard/`, `ship/` (`/ship "<idea>"` runs new → research → storyboard → audio → visual QA → check → Studio, then stops; render only after the user's OK).

- **`research.md`** (`scripts/lib/research.ts`, `parseResearch` / `checkResearch`). Sections: `## Facts` table `| id | Fact | Sources | Status |`, `## Hook candidates`, `## Cut`, `## Evidence` (quotes), `## Notes`. Status: `confirmed` (≥ 2 different sites), `single-source` (1 site; narration must hedge it), `derived` (computed from other fact ids, no URL needed). Wikipedia alone → warning. At least 5 facts.
- **Sites.** One site = one host. Paper repositories (`pmc.ncbi.nlm.nih.gov`, `pubmed…`, `ncbi.nlm.nih.gov`, `europepmc.org`, `doi.org`) count each article (host + path) as its own site.
- **Only cite a URL that was opened.** Pages the fetcher could not open (captcha, 403) are not cited; note them in `## Notes`.
- **Scene `facts`** (`["F1", …]`, schema field) link each scene to the facts it states. `validate` errors on an unknown id, warns on a scene without facts (except `outro`) and on a single-source fact without a hedge word (`HEDGE` in `scripts/validate.ts`: about, up to, around, may, …).
- **§12 rules** (`scripts/lib/rules.ts`, `RULES`): 90–150 words, 6–12 scenes, the hook (last word of scene 1) ends by 2.0 s, length 30–60 s, ≤ 22 words per scene. Uses the VO timeline when fresh, else the estimate. Warnings in `validate`, errors in `--strict` / `npm run storyboard`.
- **`script.md`** is GENERATED by `npm run storyboard`. Never edit it; edit `storyboard.json`. Its Cues table shows the word each label/SFX `atWord` lands on — read it to catch off-by-one cues.
- **Estimate.** `timing.ts` constants were refit on real VO (speed 1.1): within about 0.3 s per scene. Still check the hook after `npm run audio`.
- **Shared drawing helpers** `remotion/src/assets/draw.ts` (pure): `disc`, `tube` (lit round tube), `pointAt`, `resample`, `resampleBy` (spacing-based, use it for long tubes so they do not look like beads), `sparks`, `impact(t, hitAt)`. Shared assets from Phase 3: `Arm` (x-ray elbow + ulnar nerve), `Hand` (ulnar highlight), `Nerve` (pinch, zap).

## Known decisions

- **Theatre.js:** `@theatre/r3f@0.7.2` (latest, unmaintained since 2024) needs R3F v8 / React 18. This repo uses R3F v9 / React 19 (needed by drei 10 and `@react-three/postprocessing` 3). So only `@theatre/core` + `@theatre/studio` are installed. The Theatre camera binding (SPEC §9) is a small custom component built in Phase 4.
- **Rapier** (`@dimforge/rapier3d-compat`) is installed in Phase 4, when the bake script is built.
- **Theatre in the storyboard:** `camera.mode: "theatre"` is accepted by the schema but behaves like `auto` until Phase 4.
