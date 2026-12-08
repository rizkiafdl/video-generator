# 8bit-bio — art direction

Read this before you create or change any scene or asset in this style.
Hard numbers live in `tokens.json`; this file is the intent behind them.
Reference direction: retro pixel-art anatomy explainers (cross-sections, 2-line labels,
slow-mo zooms). Use it as direction only. Never copy anyone's art, characters or branding.

## Look

- **Pixel art, rendered at 1/4 resolution** (`pixelScale: 4` → a 270×480 art canvas for a
  1080×1920 frame), upscaled with nearest-neighbour. No smooth edges in the art layers.
- **Closed palette.** 11 base colors × 3 shades (`shading.steps: 3`) + the outline color.
  Every art pixel snaps to that set. Never introduce a new color; if you need one, change
  the palette in `tokens.json` (and accept that it reskins everything).
- **Shading by dither**, not by new colors. Draw gradients between shades of one palette key
  (`paint(key, -1)` → `paint(key, +1)`); the quantizer turns them into a Bayer dither.
- **1-px dark outline** (`#1A1423`) around every asset silhouette. It is added
  automatically by `PixelCanvas`; do not draw it by hand.
- **Light from the top.** Lighter shade on top edges, darker shade on bottoms and bellies.
- Background is the near-black purple `bg`. Keep it dark so subjects and labels pop.

## Composition

- Vertical 9:16. One subject per scene, big — at least 40% of the frame width.
- Keep everything that matters inside the safe area: out of the bottom 20% and the
  right 12% (platform UI), and above the caption band.
- Cross-sections read top → bottom: outside (water/air) → skin → fat → muscle → bone.
- Leave the upper third free for the headline in hook and outro scenes.

## Motion language

- **Fast and snappy.** Cuts on the beat of the narration, no crossfades.
- **Stepped motion for UI.** Labels and titles pop in with 2–3 stepped frames
  (overshoot, settle), never a smooth fade.
- **Camera:** slow `easeInOutCubic` push-ins toward the detail being explained.
  Max zoom 2.5×. Zooming scales the pixels too — that is intended.
- **Slow-mo** for the "money shot" (bite, impact): turn on `camera.slowmo`. Motion runs at
  `slowmoRate` (0.35×) and the `> SLOW-MO` tag blinks top-left.
- Idle motion (wriggle, float, drift) stays small and loops; never static for > 1s.

## Labels

- Press Start 2P, upper case, 2 lines: **main** (≤ 12 chars, cream `label`) +
  **sub** (≤ 18 chars, yellow `accent`).
- Dashed leader line from a yellow square anchor dot to the box.
- Tone: punchy numbers and nouns. `3 JAWS / 300 TEETH`, not sentences.
- Max 2 labels on screen at once. Each lands on the narration word it names (`atWord`).

## Captions

- Word-by-word, Press Start 2P 48 px, upper case, cream with a 6 px dark pixel outline.
  The spoken word turns yellow.

## Do / don't

- ✅ Original, simple, readable silhouettes. Exaggerate the feature being explained.
- ✅ Gross-but-cute: wet, squishy biology rendered playfully.
- ❌ No photo textures, no soft glows, no blur, no gradients that are not dithered.
- ❌ No text inside the art layers (it would get quantized). Text is always UI.
- ❌ No copied characters, logos or layouts from reference accounts.
