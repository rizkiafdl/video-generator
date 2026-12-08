# Bitreel

Type one idea, get a fast-paced 1080×1920 science short for IG Reels / TikTok.
Remotion + React Three Fiber + ElevenLabs, orchestrated by Claude Code. Full spec: [`SPEC.md`](.context/project-management/SPEC.md).

## Quick start

Needs **Node 24** (see `.nvmrc`; 20.19+ / 22.13+ also work) and **ffmpeg** on your PATH (`brew install ffmpeg`).

```sh
git clone <repo-url> bitreel && cd bitreel
npm run setup          # npm ci + Remotion Chrome + Playwright Chromium + doctor
cp .env.example .env   # add ELEVENLABS_API_KEY (only to generate new audio)
npm run studio         # open Remotion Studio: every project, its cover, the style card
npm run render how-leeches-work   # → projects/how-leeches-work/out/final.mp4 + thumb.png
```

All versions are pinned in `package.json` and `package-lock.json`, so `npm ci` gives the same tree on every machine.

## Scripts

| Command                       | What                                                                        |
| ----------------------------- | --------------------------------------------------------------------------- |
| `npm run setup`               | Install everything a fresh clone needs                                      |
| `npm run doctor`              | Check node, ffmpeg, `.env`                                                  |
| `npm run studio`              | Remotion Studio — preview and edit props                                    |
| `npm run new "<idea>"`        | Start a video: `projects/<slug>/research.md` from the template              |
| `npm run storyboard <slug>`   | Check research + storyboard rules strictly, write `script.md`               |
| `npm run audio <slug>`        | Generate voice-over, SFX and music with ElevenLabs (only what changed)      |
| `npm run thumb <slug>`        | Render only the cover image `projects/<slug>/out/thumb.png`                 |
| `npm run render [slug]`       | Render + master `projects/<slug>/out/final.mp4`, `thumb.png`, `report.json` |
| `npm run validate`            | Validate style tokens, asset manifest and storyboards                       |
| `npm run qa <slug> [sceneId]` | Render key frames + contact sheets to `projects/<slug>/qa/` and check them  |
| `npm run bake <slug>`         | Bake Rapier physics for `physicsDrop` scenes (commit the JSON)              |
| `npm run new-style <name>`    | Start a new style pack in `styles/<name>/`                                  |
| `npm run styleboard <style>`  | Render a style's test board to `styles/<style>/refs/board.png`              |
| `npm run check`               | Frame-driven guard, ESLint, TypeScript, tests, validate (same as CI)        |
| `npm run format`              | Prettier                                                                    |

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

- Phase 0 (setup) is done.
- Phase 1 (style system, `8bit-bio` style, 2D templates, labels, captions, safe area, visual QA) is done.
- Phase 2 (ElevenLabs voice-over with word timestamps, SFX, music, ducking, mastering to −14 LUFS, sync checks) is done. Generated audio is committed, so `npm run render how-leeches-work` works without an API key.
- Phase 3 (research + script automation) is done. In Claude Code, `/ship "<idea>"` researches the idea with sources, writes the storyboard, generates audio, runs visual QA and opens Studio. It does not render until you say so.
- Phase 4 (3D path) is done. 3D templates (`cutaway3d`, `exploded3d`, `orbitReveal`, `physicsDrop`) in the same pixel style, labels that follow 3D parts, a Theatre.js camera you can move in Studio and save, and Rapier physics baked offline (`npm run bake <slug>`). Example: `projects/whats-inside-a-cordless-drill`.

- Phase 5 (second style + polish) is done. Two styles: `8bit-bio` (pixel art) and `clean-3d` (smooth 3D, Inter font, soft UI). Any storyboard renders in either by changing only `"style"`. Try it without editing the file: `npm run render whats-inside-a-cordless-drill -- --style clean-3d`. Covers are editable in Studio (folder **thumbnails**). New looks start with `/new-style <name>` in Claude Code.

Edit a video in Studio: pick it under **projects**, change props in the right panel. Changes are saved to `projects/<slug>/storyboard.json`.

See [`SPEC.md`](.context/project-management/SPEC.md) §13 for the phase plan. Planned next: [`spec-asset-studio.md`](.context/project-management/spec-asset-studio.md).
