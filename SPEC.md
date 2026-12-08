# SPEC — "Bitreel": idea → fast-paced science short (IG Reels / TikTok)

> **How to use:** put this file in an empty folder as `SPEC.md`, open Claude Code there, and send:
>
> ```
> Read SPEC.md fully. Build it phase by phase. After each phase, run its acceptance
> checks, show me the result, and wait for my "go" before the next phase.
> Ask me questions only when a decision is truly blocking.
> ```

---

## 1. Goal

I type one idea (e.g. *"how leeches work"*). The system:

1. Researches facts on the web, with sources.
2. Writes a 30–60s fast-paced script (hook in the first 2s).
3. Turns it into a structured storyboard.
4. Generates voiceover, retro SFX and music.
5. Builds visuals as **2D scenes** and **3D scenes (three.js via React Three Fiber)**, all inside Remotion, in a selectable **style pack**.
6. Renders a 1080×1920 MP4 with captions and callout labels.
7. Lets me review and tweak visually (Remotion Studio + Theatre.js) before the final render.

Reference looks: `8bit_sciences` (pixel-art anatomical cross-sections, retro 2-line labels, slow-mo zooms) and `gutsofit` (3D exploded cutaway with callouts). Use these as style direction only; never copy their art or branding.

## 2. Non-goals (for now)

- No Blender / external 3D app. All 3D is code (three.js) inside Remotion.
- No live screen recording. Everything renders frame by frame.
- No auto-posting until the optional last phase.
- No custom web UI. Remotion Studio and Theatre.js Studio are the controllers.

## 3. Stack (verify each against current docs before use; pin versions)

| Concern | Tool |
|---|---|
| Orchestration | Claude Code + project skills in `.claude/skills/` |
| Timeline, 2D, captions, assembly, render, main controller | **Remotion** + its official Agent Skills / Claude Code plugin |
| 3D | **three.js** via **React Three Fiber** inside **`@remotion/three`** (`<ThreeCanvas>`), plus drei |
| 3D look | **`@react-three/postprocessing`** (pixelation, outlines, palette/dither passes) |
| Camera & 3D keyframe editing | **Theatre.js** (`@theatre/core`, `@theatre/studio`, `@theatre/r3f`) — dev-time editor, state saved as JSON |
| Physics | **Rapier** (`@dimforge/rapier3d-compat`) — **baked offline**, never live in render |
| Asset optimization | meshoptimizer / gltf-transform for imported glTF (low priority) |
| Visual QA | **Playwright** — screenshots of chosen frames for Claude to inspect |
| Voice, SFX, music | **ElevenLabs** (MCP or SDK); TTS **with word timestamps** |
| Media utils | ffmpeg |
| Research | Claude's web search / fetch |
| Validation | zod |

Secrets in `.env` (`ELEVENLABS_API_KEY=...`), never committed. Provide `.env.example`.

## 4. The frame-driven rule (most important constraint)

Every pixel of frame N must be a **pure function of N** (and the inputs). Remotion renders frames out of order and in parallel, and scrubbing jumps around.

- ❌ `useFrame()` from R3F, `requestAnimationFrame`, `+=` accumulators, `Date.now()`, `performance.now()`, unseeded `Math.random()`, self-playing timelines.
- ✅ `useCurrentFrame()` + `interpolate()` / `spring()`.

Library adapters (put each in `remotion/src/three/adapters/`):

| Library | Adapter |
|---|---|
| GSAP / tween timelines | build paused, `tl.seek(frame / fps)` |
| glTF `AnimationMixer` | `mixer.setTime(frame / fps)` |
| Shader time | `uTime = frame / fps` |
| Particles / noise | seeded PRNG keyed by frame + particle id |
| Rapier | bake script → `physics/<sceneId>.json` (per-frame position + quaternion per body); playback component reads by frame. Do not use `@react-three/rapier` at render time. |
| Theatre.js | `sequence.position = frame / fps`; studio only loaded in dev |
| OrbitControls | dev only, stripped from render |

Also:
- All async loads (models, textures, fonts) wrapped in `delayRender()` / `continueRender()`.
- Configure Chrome GL for headless WebGL rendering per Remotion docs (check in Phase 0).
- Add a lint rule / grep check that fails CI if `useFrame(` or `Math.random(` appears under `remotion/src/`.

## 5. Repository layout

```
bitreel/
├─ SPEC.md
├─ CLAUDE.md                        # short project rules incl. §4 (create in Phase 0)
├─ .env.example
├─ .claude/skills/
│  ├─ research/SKILL.md
│  ├─ storyboard/SKILL.md
│  ├─ audio/SKILL.md
│  ├─ scene-3d/SKILL.md
│  ├─ new-style/SKILL.md
│  ├─ visual-qa/SKILL.md
│  └─ ship/SKILL.md
├─ styles/
│  ├─ 8bit-bio/                     # pixel art (default)
│  │  ├─ tokens.json
│  │  ├─ STYLE.md
│  │  ├─ refs/                      # my reference stills
│  │  └─ assets/                    # style-specific assets
│  ├─ clean-3d/                     # glossy cutaway look (Phase 5)
│  └─ _shared/assets/               # reskinnable assets usable by any style
├─ assets/manifest.json             # catalog of all assets: name, path, style, tags, props
├─ projects/<slug>/
│  ├─ research.md
│  ├─ script.md
│  ├─ storyboard.json               # SINGLE SOURCE OF TRUTH per video
│  ├─ theatre/state.json            # camera/3D keyframes from Theatre.js
│  ├─ physics/<sceneId>.json        # baked Rapier sims
│  ├─ audio/ vo.mp3 vo.timestamps.json sfx/*.mp3 music.mp3
│  ├─ qa/                           # Playwright screenshots
│  └─ out/final.mp4  thumb.png
├─ remotion/src/
│  ├─ Root.tsx
│  ├─ Bitreel.tsx                   # storyboard.json → scenes
│  ├─ style/                        # StyleProvider, useStyle(), token loader
│  ├─ scenes/2d/                    # 2D templates (§8)
│  ├─ scenes/3d/                    # 3D templates (§8)
│  ├─ three/                        # ThreeStage, adapters/, postfx/, physics playback
│  └─ ui/                           # Label, Caption, TitleCard, SlowMoTag, SafeArea
└─ scripts/
   ├─ new.ts                        # npm run new "<idea>"
   ├─ validate.ts                   # zod-validate storyboard + tokens + manifest
   ├─ bake-physics.ts               # npm run bake <slug> <sceneId>
   ├─ qa-frames.ts                  # Playwright: screenshot given frames
   └─ render.ts                     # npm run render <slug>
```

## 6. Style system

### 6.1 Style pack = `tokens.json` + `STYLE.md` + `refs/` + `assets/`

- **`tokens.json`** — hard numbers, imported by code (enforced):

```json
{
  "name": "8bit-bio",
  "palette": { "skin": "#E8A27C", "fat": "#F2D16B", "muscle": "#C84B5A", "bone": "#F4EEE0",
               "creature": "#5B4A2E", "accent": "#FFD84A", "bg": "#1A1423", "label": "#FFF4C2" },
  "pixelScale": 4,
  "outline": { "width": 1, "color": "#1A1423" },
  "shading": { "steps": 3, "dither": true },
  "label": { "font": "PressStart2P", "case": "upper", "leaderLine": "dashed", "lines": 2 },
  "camera": { "defaultEase": "easeInOutCubic", "maxZoom": 2.5 },
  "postfx3d": { "pixelate": 4, "toon": true, "paletteQuantize": true },
  "music": { "defaultPrompt": "upbeat 8-bit chiptune, 120bpm, loopable" },
  "sfx": { "flavor": "8-bit, retro game" }
}
```

- **`STYLE.md`** — art direction in words (composition, mood, motion language, label tone, do/don't). Claude reads it before creating any scene or asset.
- **`refs/`** — images Claude looks at for comparison during visual QA.
- Validate tokens with zod. Palette is closed: assets may only use palette colors (QA check).

### 6.2 Assets

- Assets are React components (2D SVG/canvas or 3D R3F) with props, e.g. `<Leech jaws={3} biting />`.
- **Shared assets never hard-code look**: they read `useStyle()` (palette, outline, shading) so they reskin per style.
- **Resolution order** for an asset name: `styles/<active>/assets/` → `styles/_shared/assets/` → create new in the active style pack and register in `manifest.json`.
- `manifest.json` entry: `{ name, path, style | "shared", kind: "2d"|"3d", tags[], props{} }`. Claude must search the manifest before creating a new asset.

### 6.3 Selecting styles

- `storyboard.json` → `"style": "8bit-bio"`.
- Per-scene `"styleOverride": { ...partial tokens }` for one-offs.
- Studio exposes `style` as an input prop so I can preview the same storyboard in any installed style.

## 7. storyboard.json schema (zod-enforced)

```jsonc
{
  "slug": "how-leeches-work",
  "title": "How Leech Work",
  "style": "8bit-bio",
  "fps": 30, "width": 1080, "height": 1920,
  "voice": { "voiceId": "<id>", "speed": 1.1 },
  "music": { "prompt": null, "volume": 0.18 },          // null → style default
  "scenes": [
    {
      "id": "s01",
      "narration": "A leech has three jaws and three hundred tiny teeth.",
      "renderer": "2d",                                 // "2d" | "3d"
      "template": "crossSection",
      "visual": "side view of a leg in swamp water, leeches latch on, impact flash",
      "assets": ["Leg", "Leech"],
      "labels": [{ "text": "3 JAWS", "sub": "300 TEETH", "anchor": [0.62, 0.48], "atWord": 3 }],
      "camera": { "mode": "auto", "zoom": [1, 1.6], "slowmo": false },   // "auto" | "theatre"
      "physics": null,                                  // or { "bake": "physics/s01.json" }
      "sfx": [{ "prompt": "squelch bite", "atWord": 2 }],
      "styleOverride": null,
      "props": {}                                       // template-specific, editable in Studio
    }
  ]
}
```

Rules:
- Scene durations are **derived from VO word timestamps** (+ small padding), never hard-coded.
- `atWord` indexes the scene's narration words; labels and SFX land on that word.
- Every text, color and timing I might tweak is a Remotion input prop (zod schema) → editable in Studio.

## 8. Scene templates

**2D** (`scenes/2d/`): `titleHook`, `crossSection` (layered tissue/material bands), `zoomIn` (+ optional `SLOW` tag), `labelCallout` (leader line + 2-line label), `exploded2d`, `particles`, `outro`.

**3D** (`scenes/3d/`), all inside `<ThreeStage>` (= `ThreeCanvas` + style lighting + postfx from tokens):
- `cutaway3d` — object with a section plane/clipping to reveal internals.
- `exploded3d` — parts separate along axes over time.
- `orbitReveal` — camera arcs around the subject.
- `physicsDrop` — plays a baked Rapier sim (things falling, colliding, scattering).
- 3D labels: project 3D anchor points to screen and draw the same `labelCallout` UI in 2D on top.

3D models: build procedurally from primitives where possible; imported glTF goes through gltf-transform/meshoptimizer and is registered in the manifest.

## 9. Camera control

- `camera.mode: "auto"` — Claude writes keyframes in the scene (position, lookAt, fov, ease) → driven by `interpolate`.
- `camera.mode: "theatre"` — the scene uses a Theatre.js sheet. In dev (`npm run studio`), Theatre.js Studio overlays the Remotion preview so I can drag the camera, set keyframes, edit curves. State saves to `projects/<slug>/theatre/state.json`; render uses `@theatre/core` only, with `sequence.position = frame / fps`.
- Claude can read and edit `theatre/state.json` too, so we share one source of truth.

## 10. Visual QA loop (how Claude checks its own work)

`/visual-qa <slug> [sceneId]`:
1. Pick key frames (scene start, each label's `atWord`, scene end).
2. `scripts/qa-frames.ts` renders those stills (Remotion still render or Playwright on Studio).
3. Claude views them next to `styles/<style>/refs/` and checks: framing, label legibility, safe area (keep text out of bottom ~20% and right ~12% for IG/TikTok UI), palette compliance, nothing empty/black (failed load).
4. Fix and repeat, max 3 rounds, then report remaining issues to me.

## 11. Commands

```
npm run new "<idea>"            # scaffold projects/<slug>
/research <slug>                # → research.md (≥5 facts, each with source URL)
/storyboard <slug>              # → script.md + storyboard.json (validated)
/audio <slug>                   # → VO + timestamps, SFX, music
/scene-3d <slug> <sceneId>      # build/adjust a 3D scene (+ bake physics if needed)
npm run bake <slug> <sceneId>   # bake Rapier sim
/visual-qa <slug> [sceneId]     # screenshot + self-check
/new-style <name> [--from <style>] [--refs <dir>]   # create a style pack
npm run studio                  # Remotion Studio (+ Theatre.js in dev) = my controller
npm run render <slug>           # → out/final.mp4 + thumb.png
/ship "<idea>"                  # new → research → storyboard → audio → scenes → visual-qa → open Studio; waits for my OK before render
```

## 12. Skill requirements

- **research** — multiple sources, prefer primary/edu/gov; facts with URLs; list of hook candidates; flag single-source facts; cut anything unverifiable.
- **storyboard** — hook ≤ 2s; 90–150 words (~45s); one idea per scene; 6–12 scenes; choose `renderer`, `template`, `assets` per scene (prefer existing manifest assets); validate until it passes.
- **audio** — TTS with word timestamps; one SFX per cue flavored by the style's `sfx.flavor`; loopable music from style default or override; mix: voice ≈ -14 LUFS integrated, music ducked under voice.
- **scene-3d** — follow §4 strictly; use `ThreeStage`; bake physics when needed; run visual-qa after.
- **new-style** — from `--from` copy or from reference images: draft `tokens.json` + `STYLE.md`, render a style test board (one 2D and one 3D sample scene) for my review.
- **visual-qa** — as §10.
- **ship** — full chain, stops in Studio for approval.

## 13. Phases & acceptance checks

**Phase 0 — Setup**
- Repo per §5, Remotion project + agent skills, `@remotion/three`, R3F, drei, postprocessing, Theatre.js, zod, Playwright, ffmpeg check, `.env.example`, `CLAUDE.md` (includes §4 rules), frame-driven lint check, headless GL config.
- ✅ `npm run studio` shows a placeholder 1080×1920 comp with a spinning (frame-driven) 3D cube; `npm run render` outputs an MP4 with no flicker; lint check fails on a test `useFrame(`.

**Phase 1 — Style system + 2D templates (silent)**
- `StyleProvider`/`useStyle`, tokens schema, `8bit-bio` pack, manifest + resolution order, all 2D templates, `labelCallout`, captions, SafeArea overlay.
- ✅ A hand-written 5-scene storyboard renders silently; every label/text editable in Studio; `/visual-qa` runs and reports.

**Phase 2 — Audio + sync**
- ElevenLabs VO with timestamps, SFX, music, ducking; durations from timestamps; word-by-word captions.
- ✅ Labels/SFX within ±2 frames of `atWord`; no clipping; length 30–60s.

**Phase 3 — Research + script automation**
- `research`, `storyboard`, `ship` (up to Studio).
- ✅ `/ship "how the funny bone works"` → sourced research, valid storyboard, plays correctly in Studio without manual edits.

**Phase 4 — 3D path**
- `ThreeStage`, postfx from tokens (pixel look), adapters, 3D templates, 3D→2D label projection, Theatre.js camera mode, Rapier bake + playback.
- ✅ "what's inside a cordless drill" renders ≥ 2 3D scenes (cutaway + exploded motor) in pixel style with 2D labels; I can move the camera in Theatre.js, save, and the render reflects it; one `physicsDrop` scene scrubs forward and backward identically.

**Phase 5 — Second style + polish**
- `/new-style clean-3d`, reskinnable shared assets proven across both styles, thumbnail export, style test board.
- ✅ Same storyboard renders correctly in `8bit-bio` and `clean-3d` by changing only `"style"`; three different topics render end to end.

**Phase 6 — Optional publishing**
- Caption + hashtag generation; ready-to-post folder, or upload via official Instagram Graph API / TikTok Content Posting API (verify current requirements first).

## 14. Working rules for Claude Code

- Verify library/API usage against current docs before writing code; pin versions.
- Follow §4 without exception; if a library can't be made frame-driven, say so and propose an alternative.
- Prefer existing assets from the manifest; register every new asset.
- Anything I might want to tweak becomes a prop or token, not a constant.
- Keep facts honest: if research can't confirm it, cut it.
- Original art only.
- Small commits per phase; at each phase end, report what was built, how to run it, and known gaps.