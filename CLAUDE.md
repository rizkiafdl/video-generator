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

| Command | What |
|---|---|
| `npm run setup` | First run after clone: `npm ci`, Remotion Chrome, Playwright Chromium, doctor |
| `npm run doctor` | Check node, ffmpeg, `.env` |
| `npm run studio` | Remotion Studio (the user's controller) |
| `npm run render [slug]` | Render to MP4 (no slug → `out/placeholder.mp4`) |
| `npm run check` | Frame guard + eslint + tsc + tests. Run before every commit. |

## Conventions

- Remotion entry: `remotion/src/index.ts`. `remotion.config.ts` applies to the CLI only; Node scripts mirror its options in `scripts/lib/remotion.ts` (e.g. `gl: "angle"`). Keep both in sync.
- `storyboard.json` is the single source of truth per video (SPEC §7). Durations come from VO word timestamps, never hard-coded.
- Anything the user may tweak is a zod-typed Remotion input prop or a style token, not a constant.
- Search `assets/manifest.json` before creating an asset; register every new asset.
- Pin exact versions. Verify library APIs against current docs before use.
- Secrets only in `.env` (gitignored). Update `.env.example` when adding a variable.
- Facts must be sourced; cut anything unverifiable. Original art only.
- Official Remotion agent skills are vendored in `.claude/skills/remotion-*` (tracked in `skills-lock.json`; update with `npx skills update`). Project skills go next to them in `.claude/skills/<name>/`.

## Known decisions

- **Theatre.js:** `@theatre/r3f@0.7.2` (latest, unmaintained since 2024) needs R3F v8 / React 18. This repo uses R3F v9 / React 19 (needed by drei 10 and `@react-three/postprocessing` 3). So only `@theatre/core` + `@theatre/studio` are installed. The Theatre camera binding (SPEC §9) is a small custom component built in Phase 4.
- **Rapier** (`@dimforge/rapier3d-compat`) is installed in Phase 4, when the bake script is built.
