---
name: storyboard
description: Write a Bitreel video's script and storyboard.json from its research.md — hook ≤ 2 s, 90–150 words, 6–12 one-idea scenes, templates, assets (creating missing ones), labels, SFX — then run `npm run storyboard <slug>` until it passes. Use after /research, when the user runs /storyboard <slug>, or as step 3 of /ship.
---

# /storyboard `<slug>`

SPEC §7 (schema), §8 (templates), §12 (rules). Output: `projects/<slug>/storyboard.json`
(the single source of truth) and the generated `script.md`.

## 0. Read first

1. `projects/<slug>/research.md` — the only facts you may state. Respect the `## Cut` list.
2. `styles/<style>/STYLE.md` — the art direction (default style: `8bit-bio`).
3. `assets/manifest.json` — the assets that exist (search by `tags`).
4. `remotion/src/schema/storyboard.ts` and `schema/templates.ts` — the exact fields.
5. `projects/how-leeches-work/storyboard.json` — a finished example.

## 1. Write the script

| Rule (checked by `npm run storyboard`) | Value |
| --- | --- |
| Hook: scene 1's narration ends by | **2.0 s** → ≤ 7 short words |
| Total narration | **90–150 words** (≈ 30–50 s at speed 1.1) |
| Scenes | **6–12**, one idea each, ≤ 22 words |
| Length (estimated now, VO later) | **30–60 s** |

- **Shape:** hook (surprise or contradiction) → what it really is → how it works (2–4 steps)
  → the surprising number → why it matters / payoff → outro punchline (≤ 4 words + CTA).
- **Spoken English:** short sentences, second person ("your elbow"), active verbs, no jargon
  without a 3-word explanation. Read it aloud in your head at 1.1× speed.
- **Facts:** every scene lists the research ids it states in `facts`. State nothing else.
  `single-source` facts get a hedge ("about", "up to", "can"). Do not use cut claims.
- **TTS-safe text:** no `~ % & / + =`, no emoji, no brackets. Write "percent", "about".
  Digits are fine ("2004"). Avoid abbreviations the voice may read oddly, or spell them out.

## 2. Choose a template per scene

| Template | Use for | Key props / fields |
| --- | --- | --- |
| `titleHook` | scene 1 only: headline + hero asset, impact flash | `headline` (≤ 12 chars), `sub` |
| `crossSection` | layers: skin → fat → muscle → bone, soil, materials | `layers[]`, `surface`, `top` |
| `zoomIn` | push into one detail; the money shot (`camera.slowmo: true`) | `camera.zoom`, `camera.focus` |
| `labelCallout` | name parts of one subject (≤ 2 labels) | `labels[]`, `rings` |
| `exploded2d` | pull a thing apart into its parts (assets in order) | `axis`, `spread` |
| `particles` | flows: blood, signals, bubbles, sparks | `kind`, `color`, `direction`, `count` |
| `outro` | last scene: punchline headline + CTA | `headline`, `cta` |

- Change template or framing every scene: no two identical scenes in a row.
- Renderer is `"2d"` for all of these (3D templates come in Phase 4).
- `camera`: `{ "mode": "auto", "zoom": [1, 1.3], "focus": [x, y], "slowmo": false }`. Max zoom 2.5.

## 3. Assets

- Search the manifest by name and `tags`. Reuse and recolor through props before you make a
  new asset.
- **If no asset fits, create one** (SPEC §6.2):
  1. `styles/_shared/assets/<Name>.tsx` for a reskinnable subject (most cases), or
     `styles/<style>/assets/` if it only makes sense in one style.
  2. `export default defineAsset({ name, kind: "2d", schema, draw })`. `draw(ctx, props, { t, paint })`
     draws centred on (0, 0) in reference pixels (the frame is 270 wide, 480 tall).
     Colors only via `paint(key, -1 | 0 | 1)`. Motion only from `t` (no state, no
     `Math.random`). No text in art. Light from the top. See `Leech.tsx` and `Tooth.tsx`.
  3. Register it in `assets/manifest.json` with `tags` and every prop documented.
  4. Look at it: `npm run qa <slug> <sceneId>` and open the contact sheet.
- Placement: `{ "name", "x", "y", "scale", "rotate", "flip", "props" }`; x/y are frame
  fractions. Keep the subject ≥ 40% of the frame width and above y ≈ 0.62 (caption band).

## 4. Labels and SFX

- Labels: `text` ≤ 12 chars, `sub` ≤ 18 chars, max 2 per scene. Punchy numbers and nouns.
- `atWord` = 0-based index into the narration split on spaces (punctuation stays attached).
  Put it on the word the label names. Count carefully: "Inside the front one," → 0, 1, 2, 3.
- `anchor` = the point on the subject in frame fractions; `dy` moves the box up (−) or down (+).
  Two labels: one with `dy` < 0, one with `dy` > 0.
- SFX: one per scene, a short sound description (the style flavor is added), `atWord` on the
  action word. Keep `volume` at 1 unless the user asks.
- `voice` and `music`: leave the defaults (`voiceId: ""`, `prompt: null`) unless asked.

## 5. Check until it passes

```bash
npm run storyboard <slug>
```

It runs `validate --strict` (schema, assets and their props, label layout, research.md,
fact ids, the rules above) and writes `script.md`. Repeat until it prints ✓. Fix warnings
too: label clamped/overlapping → move `anchor`/`dy`; scene without facts → add ids or cut
the claim; single-source fact → hedge the wording.

Once a storyboard.json exists, Studio shows the project. After `/audio`, run this again:
the hook and length are then measured on the real voice.
