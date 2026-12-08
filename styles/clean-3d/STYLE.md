# clean-3d — art direction

Read this before you create or change any scene or asset in this style.
Hard numbers live in `tokens.json`; this file is the intent behind them.
Reference direction: clean 3D explainers (exploded cutaways, crisp callouts, soft studio
light). Use it as direction only. Never copy anyone's art, characters or branding.

## Look

- **Smooth, full resolution.** `pixelScale: 1`, `raster2d.quantize: false`,
  `postfx3d.pixelate: 1` (antialiased), `toon: false`. Nothing is snapped to the palette,
  so antialiased edges and gradients are fine. QA skips the palette check for this style.
- **Same 11 palette keys as every style**, tuned for a modern look: deep slate `bg`,
  near-white `label`, coral-orange `accent`, teal `water`, cool grey `metal`, slate
  `creature`. Shared assets pick colors by key, so they reskin without code changes.
- **Soft shading.** 3D light blends continuously along each key's 5-step ramp
  (`shading.steps: 5`), with a small specular highlight and a faint rim. 2D gradients
  (e.g. the radial background) are real canvas gradients.
- **Thin dark outline** (`#0B1017`, 3 px at 1080 wide) around 3D parts (inverted hull)
  and 2D shapes (silhouette stamp in `PixelCanvas`). Never draw it by hand.
- **Light from the top-front.** Keep `props.light` roughly `[0.4, 1, 0.6]`-ish so tops
  read lighter.
- Dark background so the teal/orange subjects and white labels pop. Prefer `pattern:
"grid"` (blueprint feel) or `"radial"` (studio vignette); avoid `"stripes"`.

## Composition

- Vertical 9:16. One subject per scene, big — at least 40% of the frame width.
- Keep everything that matters inside the safe area: out of the bottom 20% and the
  right 12% (platform UI), and above the caption band.
- 3D: three-quarter views read best; exploded parts separate along one axis at a time.
- Leave the upper third free for the headline in hook and outro scenes.

## Motion language

- **Calm and precise.** Same cut rhythm as the narration, but UI motion is eased, not
  stepped: labels, titles and tags fade and scale in over ~10 frames (`ui.kit: "clean"`).
- **Camera:** `easeInOutCubic` push-ins and orbits; max zoom 2.5×.
- **Slow-mo** for the key moment: `camera.slowmo` (0.35×); the `SLOW-MO ×0.35` chip shows
  top-left (no blinking cursor).

## Labels

- Inter Bold, upper case, 2 lines: **main** (≤ 14 chars, white `label`) + **sub**
  (≤ 20 chars, orange `accent`).
- Solid leader line with round caps from a round orange anchor dot (with a halo ring) to
  a rounded box (`ui.radius: 14`) with an orange border and a soft shadow.
- Tone: short nouns and numbers, same as every style. Max 2 labels on screen.

## Captions

- Word-by-word, Inter Bold 58 px, sentence case (`caption.case: "none"`), white with a
  soft dark stroke and shadow. The spoken word turns orange.

## Do / don't

- ✅ Clean silhouettes, generous spacing, one accent color per scene.
- ✅ Show mechanisms: cutaways and exploded views are this style's home.
- ❌ No pixel fonts, no hard offset shadows, no dithering.
- ❌ No photo textures or heavy glow; the look is flat-shaded 3D with a soft highlight.
- ❌ No text inside the art layers. Text is always UI.
- ❌ No copied characters, logos or layouts from reference accounts.
