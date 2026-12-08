---
name: visual-qa
description: Render key frames of a Bitreel project, look at them, fix what is wrong and repeat (max 3 rounds). Use after building or changing scenes, templates, assets or a style, and when the user runs /visual-qa <slug> [sceneId].
---

# /visual-qa `<slug>` `[sceneId]`

SPEC §10. You check your own work by looking at rendered frames, not by reading code.

## 1. Render key frames and run the automatic checks

```bash
npm run qa <slug> [sceneId]
```

`scripts/qa-frames.ts` validates the storyboard, then renders these stills per scene to
`projects/<slug>/qa/<sceneId>_f<frame>_<tag>.png`:

| tag       | frame                                                          |
| --------- | -------------------------------------------------------------- |
| `start`   | scene start + 3                                                |
| `labelN`  | label N's `atWord` frame + time to finish typing (`labelTypeFrames`) |
| `end`     | last frame − 1                                                 |

It also writes `<sceneId>_sheet.png` (all key frames side by side, 360×640 each) with:

- **red lines**: the safe-area edges. Right edge = 88% width, bottom edge = 80% height.
  Platform UI (IG/TikTok buttons, caption bar) covers everything past them.
- **cyan line**: the top of the caption band. Only captions go between cyan and red.

Automatic checks (printed, and stored in `qa/report.json`):

- **blank**: one color covers > 97% of a frame → failed load or empty scene.
- **palette**: < 97% of pixels (at 1/4 size) are in the scene's closed palette. Pixel
  styles only (`raster2d.quantize: true`); smooth styles like `clean-3d` antialias and skip it.
- **labels**: a label is pushed inside the safe area (`clamped`), does not fit (`overflows`),
  or two labels overlap.

Times come from the VO word timestamps when the audio is fresh, else from the estimate.

To check the same storyboard in another installed style without editing it:
`npm run qa <slug> -- --style <name>` (stills and report go to `projects/<slug>/qa/<name>/`).
Compare with `styles/<name>/refs/board.png` (the approved style test board).

## 2. Look at every contact sheet

Open each `qa/<sceneId>_sheet.png` with the Read tool. Open a full-size still when a
detail is unclear. If `styles/<style>/refs/` has images, open 1–2 of them for comparison.

Check, per sheet:

1. **Framing** — the subject is readable, not cut off by the frame edge or the safe lines,
   not lost in empty space. Zoom scenes still show the focus point at the end.
2. **Labels** — legible, fully typed at their `labelN` frame, leader line points at the
   right part of the subject, no overlap with each other or with the subject's key detail.
3. **Safe area** — no text right of the red vertical line or below the cyan line,
   except captions in the band. Art may extend past the lines; text may not.
4. **Captions** — one or two lines, inside the band, the active word highlighted, no
   caption from the previous scene on the `start` frame.
5. **Palette / pixel look** — hard pixels, no blur or smooth gradients, no colors outside
   the style (off-palette shows as muddy or blended edges). Pixels are one size everywhere.
6. **Nothing empty or black**; no magenta "missing asset" box.
7. **Style** — read `styles/<style>/STYLE.md` once per run and compare: composition,
   motion cues (flash, shake, slow-mo tag), do/don't list.

## 3. Fix and repeat (max 3 rounds)

- Fix the cause at the lowest level that is right: storyboard values (anchor, `dy`, `side`,
  zoom, focus, asset x/y/scale) for one-off problems; template or `ui/` code when the same
  problem appears in several scenes; tokens only if the style itself is wrong.
- Every fix keeps the frame-driven rule (CLAUDE.md, SPEC §4). Run `npm run check` after code changes.
- Re-run `npm run qa <slug> <sceneId>` for the changed scenes only. A single-scene run
  updates its entry in `report.json` and keeps the others.
- Stop after 3 rounds even if issues remain.

## 4. Report to the user

Short list, per scene: ✓ or the remaining issues, and what you changed in each round
(file + one line). Give the sheet paths so the user can look. Do not render the final video
unless the user asks (`npm run render <slug>`).
