# Bitreel

Type one idea, get a fast-paced 1080×1920 science short for IG Reels / TikTok.
Remotion + React Three Fiber + ElevenLabs, orchestrated by Claude Code. Full spec: [`SPEC.md`](SPEC.md).

## Quick start

Needs **Node 24** (see `.nvmrc`; 20.19+ / 22.13+ also work) and **ffmpeg** on your PATH (`brew install ffmpeg`).

```sh
git clone <repo-url> bitreel && cd bitreel
npm run setup          # npm ci + Remotion Chrome + Playwright Chromium + doctor
cp .env.example .env   # add ELEVENLABS_API_KEY (needed from Phase 2)
npm run studio         # open Remotion Studio
npm run render         # → out/placeholder.mp4
```

All versions are pinned in `package.json` and `package-lock.json`, so `npm ci` gives the same tree on every machine.

## Scripts

| Command | What |
|---|---|
| `npm run setup` | Install everything a fresh clone needs |
| `npm run doctor` | Check node, ffmpeg, `.env` |
| `npm run studio` | Remotion Studio — preview and edit props |
| `npm run render [slug]` | Render an MP4 |
| `npm run check` | Frame-driven guard, ESLint, TypeScript, tests (same as CI) |
| `npm run format` | Prettier |

## Layout

```
remotion/src/        Remotion code (entry: index.ts)
scripts/             Node CLIs (render, doctor, checks)
styles/<name>/       Style packs: tokens.json, STYLE.md, refs/, assets/
assets/manifest.json Catalog of reusable assets
projects/<slug>/     One folder per video (storyboard.json is the source of truth)
.claude/skills/      Claude Code skills (official Remotion skills + project skills)
```

## Status

Phase 0 (setup) is done. See `SPEC.md` §13 for the phase plan.
