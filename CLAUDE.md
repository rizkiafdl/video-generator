# Bitreel — project rules

Idea → researched, voiced, 30–60s 1080×1920 science short. Full spec: `.context/project-management/SPEC.md` (read it before any phase work). "SPEC §N" below refers to that file.
Build phase by phase (SPEC §13). After each phase: run its acceptance checks, report, wait for the user's "go".

Planned work (in progress, AS0 done, AS1 next): `.context/project-management/spec-asset-studio.md` — scenery backdrops (layered, parallax, calm zone, more palette keys) and the Asset Studio preview workflow. Phases AS0–AS5; same rule: report and wait for "go" after each.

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

| Command                               | What                                                                                                                                                      |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run setup`                       | First run after clone: `npm ci`, Remotion Chrome, Playwright Chromium, doctor                                                                             |
| `npm run doctor`                      | Check node, ffmpeg, `.env`                                                                                                                                |
| `npm run studio`                      | Remotion Studio (the user's controller)                                                                                                                   |
| `npm run audio <slug> [--force]`      | ElevenLabs VO (word timestamps), SFX, music → `projects/<slug>/audio/`. Only missing/stale parts. `-- --style <name>`: another style's SFX/music          |
| `npm run render [slug]`               | Validate, render, master to −14 LUFS, check length/clipping/loudness/sync → `out/final.mp4`, `thumb.png`, `report.json` (no slug → `out/placeholder.mp4`) |
| `npm run thumb <slug>`                | Cover image only (storyboard `thumbnail`) → `out/thumb.png`                                                                                               |
| `npm run new "<idea>"`                | Create `projects/<slug>/research.md` from the research template (`-- --slug x` to pick the slug)                                                          |
| `npm run storyboard <slug>`           | Strict validate (research + §12 rules are errors), then write the generated `script.md` (script, cue table, facts used)                                   |
| `npm run validate [slug] [--strict]`  | zod-validate every style's tokens, the manifest, every storyboard, research.md; label layout + §12 rule warnings (`--strict`: errors)                     |
| `npm run qa <slug> [sceneId]`         | Key-frame stills, contact sheets and automatic checks (3D: determinism) → `projects/<slug>/qa/` (used by `/visual-qa`)                                    |
| `npm run bake <slug> [sceneId]`       | Rapier physics bake for `physicsDrop` scenes → `projects/<slug>/physics/<sceneId>.json`. Only missing/stale (`--force` = all)                             |
| `npm run new-style <name>`            | Scaffold `styles/<name>/` (`-- --from <style> --refs <dir>`)                                                                                              |
| `npm run styleboard <style>`          | Style test board (style card + 2D + 3D sample) → `styles/<style>/refs/board.png`                                                                          |
| `npm run font-metrics "<Family>" <w>` | Measure a Google font's glyph widths → generated `remotion/src/style/font-metrics.ts`                                                                     |
| `npm run check`                       | Frame guard + eslint + tsc + tests + validate. Run before every commit.                                                                                   |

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

## 3D path (Phase 4)

Skill: `.claude/skills/scene-3d/SKILL.md` (pieces, asset rules, Theatre and bake workflow, failure modes).

- **Templates** (`remotion/src/scenes/3d/`): `cutaway3d`, `exploded3d`, `orbitReveal`, `physicsDrop`, all on `Scene3dShell` (2D backdrop `PixelCanvas` + `ThreeStage` + headline/sub + labels). `ProjectContext` (set in `Bitreel.tsx`) gives 3D scenes the slug for Theatre and bakes.
- **Motion is pure** (`scenes/3d/motion.ts`): camera (`autoCamera`: `camera.path`, else template default, orbit computed as a circle), cut offset, explode amount, spin, label anchors (`anchorWorld`). Node (`scripts/lib/scene3d.ts`) uses the same functions, so validate/QA see what the render shows.
- **Pixel look without a composer.** `ThreeStage` renders the R3F canvas at `1/postfx3d.pixelate` dpr (270×480), `linear` + `flat`, no antialias, transparent, upscaled with `image-rendering: pixelated`. `materials.ts`: a toon ramp shader writes exact palette colors (lambert picks a step of the key's ramp, Bayer-dithered band edges, back faces = darkest step), an inverted hull draws the 1-art-pixel outline, one shared clipping plane makes the cutaway. `@react-three/postprocessing` is installed but not used: its async composer setup can give a blank first frame.
- **3D assets** = `defineAsset3d({ name, kind: "3d", schema, Component })`, built from `<Solid geometry color>` (palette keys only) and cached `three/geometry.ts` primitives; `<Whole>` keeps inner parts unclipped in a cutaway. A storyboard places them with `at` / `turn` (degrees) / `scale` / `flip`. Shared: `Drill`, `Planetary`, `Motor`.
- **3D labels**: `anchor3d` (local units of asset `on`) + `explode` offset, projected every frame with `projectPoint`; `anchor` is then optional/ignored. Hidden when behind the camera.
- **Theatre.js** (`camera.mode: "theatre"`, 3D scenes only): sheet = scene id, object `Camera` {position, target, fov}, defaults = the auto camera's first pose. Render reads `projects/<slug>/theatre/state.json` with `@theatre/core` (`sequence.position = frame / fps`). In Studio (not rendering) `@theatre/studio` loads; its toolbar save icon writes the state file via `writeStaticFile`. Dev handle: `window.__bitreelTheatre` {studio, save, cameras}. Projects need a state to become ready, so an empty state is used when no file exists.
- **Physics**: `npm run bake` runs Rapier (`@dimforge/rapier3d-compat`) offline; `bodyAt` plays the bake back by frame (blends neighbours for slow-mo). The bake stores an input hash: stale/missing → Studio badge, validate warning, `--strict` error. Floor and tray colliders come from `staticBoxes()`, shared by bake and render.
- **Checks**: validate errors on a 2D asset in a 3D scene (and the reverse), warns on `camera.zoom` in 3D and on 3D labels without `anchor3d`. QA renders each 3D scene's mid frame fresh and after a run of earlier frames and flags > 500 px difference. Backward scrubbing is checked in Studio (`window.remotion_setFrame`), because Remotion sorts render frames.

## Second style + polish (Phase 5)

Skill: `.claude/skills/new-style/SKILL.md` (scaffold, token switches, fonts, style board, proving a storyboard in two styles).

- **Styles are data.** `8bit-bio` (pixel) and `clean-3d` (smooth). Same 20 palette keys (11 subject keys + 9 scenery keys: `sky, flora, ground, wood, haze, glow, stone, glass, deep`), so every template and shared asset reskins by key. All current assets are shared (`styles/_shared/assets/`).
- **Smooth path** (switches in `tokens.json`): `pixelScale: 1` + `raster2d.quantize: false` → `PixelCanvas` draws at full resolution, no palette snap; the outline is a tinted silhouette stamped 16× around the layer (`smoothOutline`). `DrawFn` gets `pixel: boolean` (e.g. `drawBackground` uses a real gradient when false). 3D: `postfx3d.pixelate: 1` → antialiased canvas; `toon: false` → light blends along the key's ramp + soft specular and rim (`materials.ts`). QA skips the palette check when `quantize` is off.
- **UI kit** (`tokens.ui = { kit: "pixel" | "clean", radius }`, default pixel): `ui/textStyle.ts` (`textOutline`, `boxShadow`, `popIn`). pixel = hard 8-way outlines, offset block shadows, stepped pops, typewriter labels, square anchor. clean = soft stroke + shadow, rounded boxes, eased 10-frame fades (`CLEAN_LABEL_IN`), round anchor with halo. `labelTypeFrames(text, sub, kit)` follows the kit.
- **Fonts** (`style/fonts.ts`): `PressStart2P` (mono, `advance`) and `Inter` 700 (proportional, measured `widths` from `npm run font-metrics`). `measureText()` is the only text measure (label layout, Node QA). Every UI text sets `fontWeight: FONTS[f].weight`.
- **Preview in another style** without editing the file: `--style <name>` on `qa` (→ `qa/<style>/`), `audio`, `thumb`, `render` (→ `final.<style>.mp4`, `thumb.<style>.png`, `report.<style>.json`). `loadStoryboardAs()` + `parseCli()` in `scripts/lib/project.ts`. npm needs `--` before the flags. In Studio, change `style` in the props panel (that saves to the file).
- **Audio per style.** `audio.json` keeps SFX for every installed style's `sfx.flavor` and music for every installed style's default prompt (`music` = the file's style, `musicAlt` = others; `findMusic()`). VO is shared, so styles share `voice.defaultVoiceId`.
- **Thumbnail.** Storyboard `thumbnail: { scene ("" = first), at (0–1), title ("" = none), y }`. Studio folder "thumbnails" has `<slug>-thumb` (`Cover` in `Bitreel.tsx`: the video frozen at `thumbnailFrame()` with `<Freeze>`, no captions/audio, optional title). It is a full-length Composition, not a `<Still>`: Remotion clamps the current frame to the composition length, so a 1-frame Still would freeze at frame 0. `npm run thumb` and `render` use it.
- **Style test board.** `style-card` composition (Studio folder "styles", prop `style`) + `projects/style-board` (b1 2D, b2 3D). `npm run styleboard <style>` renders them in that style → `styles/<style>/refs/board/*.png` + `board.png`. The approved boards are the style refs for visual QA.
- **Reference projects.** Storyboard `reference: true` (template-gallery, style-board) skips the §12 video rules.

## Known decisions

- **Theatre.js:** `@theatre/r3f@0.7.2` (latest, unmaintained since 2024) needs R3F v8 / React 18. This repo uses R3F v9 / React 19 (needed by drei 10 and `@react-three/postprocessing` 3). So only `@theatre/core` + `@theatre/studio` are installed. The Theatre camera binding (SPEC §9) is custom: `three/adapters/theatre.tsx`.
- **Rapier** (`@dimforge/rapier3d-compat` 0.21.0) runs only in `scripts/bake-physics.ts`, never in the bundle.
- **Theatre in 2D scenes:** `camera.mode: "theatre"` behaves like `auto` there; Theatre drives 3D scenes only.
- **Theatre sequence length** is Theatre's default (10 s); scenes are shorter, so keyframes past the scene end are never reached.
- **GSAP is not installed.** `three/adapters/timeline.ts` has a generic `seekTimeline(tl, frame, fps)` (any object with `.seek`) and `seekMixer` for glTF `AnimationMixer`.
