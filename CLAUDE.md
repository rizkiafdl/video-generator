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

| Command                       | What                                                                                                  |
| ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| `npm run setup`               | First run after clone: `npm ci`, Remotion Chrome, Playwright Chromium, doctor                         |
| `npm run doctor`              | Check node, ffmpeg, `.env`                                                                            |
| `npm run studio`              | Remotion Studio (the user's controller)                                                               |
| `npm run render [slug]`       | Validate, then render `projects/<slug>/out/final.mp4` + `thumb.png` (no slug → `out/placeholder.mp4`) |
| `npm run validate`            | zod-validate every style's tokens, the manifest, every storyboard; label layout + length warnings     |
| `npm run qa <slug> [sceneId]` | Key-frame stills, contact sheets and automatic checks → `projects/<slug>/qa/` (used by `/visual-qa`)  |
| `npm run check`               | Frame guard + eslint + tsc + tests + validate. Run before every commit.                               |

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
- **Timing.** Until Phase 2, word timings are ESTIMATED from the narration (`remotion/src/timing.ts`, `buildTimeline`). Phase 2 replaces the estimate with VO timestamps; scene lengths, label `atWord` and captions follow automatically.
- **Templates** (`remotion/src/scenes/2d/`): titleHook, crossSection, zoomIn (+ SLOW-MO tag when `camera.slowmo`), labelCallout, exploded2d, particles, outro. All use `SceneShell` + `useSceneClock` (scene-local frame, slow-mo time `t`, camera). `projects/template-gallery` shows each one.

## Known decisions

- **Theatre.js:** `@theatre/r3f@0.7.2` (latest, unmaintained since 2024) needs R3F v8 / React 18. This repo uses R3F v9 / React 19 (needed by drei 10 and `@react-three/postprocessing` 3). So only `@theatre/core` + `@theatre/studio` are installed. The Theatre camera binding (SPEC §9) is a small custom component built in Phase 4.
- **Rapier** (`@dimforge/rapier3d-compat`) is installed in Phase 4, when the bake script is built.
- **Theatre in the storyboard:** `camera.mode: "theatre"` is accepted by the schema but behaves like `auto` until Phase 4.
