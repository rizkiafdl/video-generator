---
name: new-style
description: Create a Bitreel style pack (tokens.json + STYLE.md + refs/ + assets/) from an existing style or from reference images, then render a style test board (style card + one 2D + one 3D sample scene) for the user's review. Use when the user runs /new-style <name> [--from <style>] [--refs <dir>], asks for a new look, or wants to preview a storyboard in another style.
---

# /new-style `<name>` `[--from <style>]` `[--refs <dir>]`

SPEC §6, §12, Phase 5. A style is data, not code: `tokens.json` (hard numbers, zod-checked)
and `STYLE.md` (intent). Templates and shared assets read colors by palette key through
`useStyle().paint(key, level)`, so a new pack reskins every scene and asset with no code
change. Installed styles are discovered automatically (bundle: webpackContext; Node:
`styles/*/tokens.json`).

## 1. Scaffold

```bash
npm run new-style <name> -- --from <style> [--refs <dir>]
```

`scripts/new-style.ts` copies `tokens.json` from `--from` (default: first installed style),
renames it, writes a `STYLE.md` skeleton, copies images from `--refs` into `refs/`, and
creates `assets/` (for style-only assets; shared assets stay in `styles/_shared/assets/`).

If the user gave reference images: look at them first. They are **direction only** — never
copy art, characters, logos or layouts.

## 2. Draft `tokens.json`

Schema: `remotion/src/schema/tokens.ts`. The important switches:

| Field | Pixel look (`8bit-bio`) | Smooth look (`clean-3d`) |
| --- | --- | --- |
| `pixelScale` | 4 (270-wide art canvas) | 1 (full resolution) |
| `raster2d.quantize` | true (snap to palette, dither, pixel outline) | false (antialiased; outline = silhouette stamp) |
| `shading` | 3 steps, dither | 5 steps, no dither |
| `postfx3d` | `pixelate: 4`, `toon: true` | `pixelate: 1` (antialiased), `toon: false` (soft ramp + highlight) |
| `outline.width` | 1 art pixel | 2–4 output px |
| `ui` | `{ "kit": "pixel", "radius": 0 }` | `{ "kit": "clean", "radius": 14 }` |
| fonts | `PressStart2P` | `Inter` |

Rules:

- **All 11 palette keys** (`PALETTE_KEYS`) must exist; keep their meaning (`bg` dark/back,
  `label` text, `accent` highlight, `water`, `metal`, … — shared assets depend on it). Check
  contrast of `label` on `bg` and of `accent` against both.
- **Fonts** must be in `remotion/src/style/fonts.ts`. To add a Google font:
  1. `npm run font-metrics "<Family>" <weight>` (measures glyph widths in Chromium into
     the generated `remotion/src/style/font-metrics.ts`; label layout and Node QA need them),
  2. add an entry in `FONTS` with `family`, `weight` (= the measured one), `widths` and a
     `load()` from `@remotion/google-fonts/<Family>`. Monospaced fonts only need `advance`.
- **Audio identity:** `sfx.flavor` and `music.defaultPrompt` are part of the style. Keep
  `voice.defaultVoiceId` the same as the other styles unless the user wants another voice
  (VO is shared per project; a different voice re-voices it and changes the timing).

Then write `STYLE.md` (every section of the skeleton: Look, Composition, Motion language,
Labels, Captions, Do / don't). Run `npm run validate` until the tokens parse.

## 3. Render the style test board

```bash
npm run styleboard <name>
```

`scripts/style-board.ts` renders, in `<name>`, without changing any file:

1. `style-card` (Studio folder "styles"): palette ramps, fonts, label, caption, chip, slow-mo tag,
2. `projects/style-board` scene b1: 2D `crossSection` + `Leech` + label + caption,
3. `projects/style-board` scene b2: 3D `exploded3d` + `Motor` + 2 labels,

to `styles/<name>/refs/board/*.png` and a half-size side-by-side `styles/<name>/refs/board.png`.
**Look at `board.png`** next to the refs and the `8bit-bio` board. Check: palette contrast,
label/caption legibility, outline weight, 3D shading, fonts loaded (no fallback serif).
Fix tokens and re-run (max 3 rounds). Then show the board to the user and wait for approval.

## 4. Prove it on a real storyboard

Same storyboard, only `style` changes (SPEC Phase 5). Use the `--style` flag (the file is
not edited) or change `"style"` in Studio's props panel (that one saves to the file):

```bash
npm run qa <slug> -- --style <name>        # stills → projects/<slug>/qa/<name>/
npm run audio <slug> -- --style <name>     # SFX + music in the style's flavor (kept next to the others)
npm run thumb <slug> -- --style <name>     # → out/thumb.<name>.png
npm run render <slug> -- --style <name>    # → out/final.<name>.mp4 (only after the user's OK)
```

`audio.json` keeps SFX for every installed style's `sfx.flavor` and music for every
installed style's default prompt (`musicAlt`), so switching back and forth needs no
regeneration. `render` refuses if the target style's SFX/music are missing.

## Failure modes

| Symptom | Cause / fix |
| --- | --- |
| Labels overlap or overflow only in the new style | Font metrics missing or wrong weight → `npm run font-metrics` |
| Serif fallback text in stills | Font not in `FONTS` / `load()` missing |
| QA "palette" issues in a smooth style | Expected only if `raster2d.quantize` is true; smooth styles skip the check |
| Colors in 3D off-palette in a pixel style | `toon` must be true for palette-exact 3D |
| Asset looks wrong in the new style only | It hard-codes a look; assets must use `paint(key, level)` / `<Solid color={key}>` only |
| `render` refuses: audio does not match | Run `npm run audio <slug> -- --style <name>` |
