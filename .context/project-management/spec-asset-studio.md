# Bitreel — Asset Studio + Scenery Backdrops (spec)

Status: **AS0 done (2026-12-08), AS1 next.** Written 2026-12-08. AS0 results and decisions: §15.
No product code exists yet for anything in this file.
Main project spec: `.context/project-management/SPEC.md` (moved there from the repo root by the user).
Project rules: `CLAUDE.md` (frame-driven rule, palette rule, manifest rule, pin versions, verify docs).

This spec adds two connected features:

1. **Scenery backdrops.** Rich, layered, animated, procedural backgrounds per video and per scene,
   replacing the flat `grid` / `stripes` / `radial` patterns.
2. **Asset Studio.** A preview and exploration workflow inside Remotion Studio for every asset
   (2D, 3D, and the new backdrops), driven by reference images that the user provides.

Option B (a custom "scenery lab" web page with `@remotion/player`) is **not** in scope. It is kept
in §11 for future reference.

---

## 1. Why (problem statement)

### 1.1 Backgrounds today

All backgrounds come from ONE function: `drawBackground(paint, key, pattern, t)` in
`remotion/src/pixel/patterns.ts:9`. It knows 4 patterns:

| Pattern   | What it draws                                                                 |
| --------- | ----------------------------------------------------------------------------- |
| `grid`    | base color + moving 1-unit lines every 18 ref px, one ramp step lighter        |
| `stripes` | base color + moving diagonal stripes, one ramp step lighter                    |
| `radial`  | light centre → dark edge (dithered inside ONE ramp in pixel styles, real gradient in smooth styles) |
| `none`    | flat base color                                                               |

Every pattern uses exactly one palette key (default `bg`) and its shading ramp.

The **template** chooses the pattern, not the video. So every video looks the same:

| Template                       | Background today                                                       |
| ------------------------------ | ---------------------------------------------------------------------- |
| `titleHook`                    | prop `pattern` (`grid` / `stripes` / `none`), default `grid`            |
| `labelCallout`                 | `grid`, hard-coded (`remotion/src/scenes/2d/LabelCallout.tsx:55`)       |
| `exploded2d`                   | `grid`, hard-coded (`remotion/src/scenes/2d/Exploded2d.tsx:49`)         |
| `zoomIn`, `particles`          | `radial`, hard-coded                                                    |
| `outro`                        | `stripes`, hard-coded                                                   |
| `crossSection`                 | its own layer bands (surface + tissue layers), `background="bg"`        |
| all 3D (`Stage3dProps`)        | prop `pattern` (`grid` / `stripes` / `radial` / `none`), default `grid` (`remotion/src/schema/templates.ts:110`); the R3F canvas is transparent so this 2D backdrop shows behind it |

The user does not like the grid. The user wants **rich, aesthetic scenery per video**, for example a
swamp for the leech video, not a simple 2D grid.

### 1.2 Asset creation today

- Assets are procedural code: `defineAsset({ name, kind: "2d", schema, draw })` and
  `defineAsset3d({ name, kind: "3d", schema, Component })` in `remotion/src/assets/defineAsset.ts`.
  Example: `styles/_shared/assets/Leech.tsx`.
- There is **no preview for one asset alone**. To see a new asset, it must be placed in a scene of a
  project (e.g. `projects/template-gallery`), which needs a template, narration and timing. This
  slows down every iteration.
- There is no defined workflow for "user gives a reference image → Claude writes procedural code →
  both compare the result to the reference".

---

## 2. Goals and non-goals

### 2.1 Goals

- G1. Each video (and optionally each scene) picks a **scenery backdrop** by name, with props.
- G2. Backdrops are **procedural code** with a zod schema, like assets. No image generation, no
  downloaded art. Original art only (CLAUDE.md).
- G3. Backdrops have **3–5 depth layers** that move with the camera at different speeds (parallax).
- G4. Backdrops have **ambient motion** from seeded noise: drifting particles, caustics, swaying
  plants, light rays. Every frame is a pure function of the frame number (SPEC §4).
- G5. **Depth through the ramp**: far layers are darker / lower contrast / closer to a haze color,
  so the subject and labels stay readable.
- G6. Every backdrop has a **calm zone**: the area where the subject sits, with low detail and low
  contrast. Labels and captions stay readable.
- G7. Backdrops reskin per style (`8bit-bio` pixel, `clean-3d` smooth) through palette keys, like
  assets do. The palette gets **more keys** for scenery (§4).
- G8. **Asset Studio** in Remotion Studio: one composition per asset and per backdrop, shown alone,
  with props, style switch, reference image, and (for backdrops) per-layer exploration.
- G9. A **reference → code → preview loop**: the user drops reference images, Claude writes the
  procedural code, renders contact sheets, compares, fixes, then the user explores and approves in
  Studio.
- G10. **Backward compatible.** A storyboard without a backdrop renders exactly as today.

### 2.2 Non-goals

- No AI image generation, no bitmap backgrounds, no traced or copied art from references.
- No custom web app in this scope (Option B, §11).
- No change to the VO / timing / audio pipeline.
- No new 3D environment geometry in this scope. 3D scenes keep a 2D backdrop behind the transparent
  R3F canvas (it already works). A true 3D environment is a future item (§12).

---

## 3. Concepts and terms (use these words consistently)

| Term                | Meaning                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------- |
| **asset**           | Existing: a 2D or 3D object drawn by code (`Leech`, `Drill`, …).                               |
| **backdrop**        | New: a full-frame procedural scenery made of layers (`Swamp`, `BodyInterior`, …).              |
| **layer**           | One full-frame drawing of a backdrop at one **depth**. Each layer is its own `PixelCanvas`.    |
| **depth**           | Number 0–1 per layer. 0 = at the subject plane (moves fully with the camera). 1 = infinitely far (does not move). |
| **parallax**        | Each layer uses a camera that is the scene camera scaled by `(1 − depth)`.                     |
| **haze**            | The color far layers fade toward. A palette key (`haze`).                                     |
| **calm zone**       | A rect/ellipse (frame fractions) where the subject sits. Layers lower detail and contrast there. |
| **scenery palette** | The new palette keys for scenery (§4).                                                        |
| **Asset Studio**    | The new Studio folders + compositions + script + skill for previewing assets and backdrops.   |
| **reference**       | An image from the user. Direction only. Never copied, traced or committed without permission. |

---

## 4. Palette extension

### 4.1 Why

The palette is closed (SPEC §6.1): renders may only use the palette keys, their shading ramps and
the outline color. In pixel styles, `PixelCanvas` snaps every pixel to the palette LUT
(`remotion/src/pixel/quantize.ts`). Today there are 11 keys (`remotion/src/schema/tokens.ts`):
`bg, label, accent, skin, fat, muscle, bone, blood, water, creature, metal`.

Rich scenery needs colors that these 11 keys cannot give (sky, plants, ground, wood, fog, light).
The user agreed the palette must grow, and said it will need **more than 3–4 keys**.

### 4.2 Proposal: 6 new keys → 17 total

| Key      | Meaning (keep it, shared backdrops depend on it)                         | Used by (examples)                         |
| -------- | ------------------------------------------------------------------------ | ------------------------------------------ |
| `sky`    | open far background: sky, far water column, far room wall                | swamp sky, deep sea far water, lab wall    |
| `flora`  | plants, algae, kelp, moss                                                | reeds, lily pads, kelp                     |
| `ground` | soil, mud, sand, floor, seabed                                           | swamp mud, seabed, workshop floor          |
| `wood`   | wood, warm organic hard surfaces                                          | workbench, tree trunks, roots              |
| `haze`   | fog / atmospheric depth color that far layers fade toward                | all backdrops (depth)                      |
| `glow`   | light: sun rays, lamp light, bioluminescence, highlights                 | god rays, lamp cones, deep-sea glow        |

Existing keys are reused where they fit: `water` (water surfaces), `blood` / `muscle` / `fat`
(body interior), `metal` (lab, workshop tools), `creature` (background fauna silhouettes).

Open question Q1 (§13): the final list. Candidates if 6 are not enough: `stone` (rocks, concrete),
`glass` (lab glassware), `deep` (very dark ocean / cave). Decide during AS1 after drafting the
three sample backdrops on paper.

### 4.3 What changes in code

- `PALETTE_KEYS` in `remotion/src/schema/tokens.ts`: add the new keys. `TokensSchema.palette` and
  `TokensOverrideSchema.palette` are built from `PALETTE_KEYS`, so they follow automatically.
- `styles/8bit-bio/tokens.json` and `styles/clean-3d/tokens.json`: add a hex color for every new key.
  Check contrast: `label` on `bg`, `accent` on `bg`, and `label` on `haze` / `sky` (labels can sit
  over scenery).
- `styles/*/STYLE.md`: describe the meaning of the new keys per style.
- `scripts/new-style.ts` STYLE.md skeleton: "all 11 keys must stay" → "all keys in `PALETTE_KEYS`".
  Also `.claude/skills/new-style/SKILL.md` ("All 11 palette keys").
- `CLAUDE.md` Phase 5 section: "Same 11 palette keys" → the new count.
- `StyleCard.tsx` already maps over `PALETTE_KEYS`; check the grid still fits the 1080×1920 card
  (17 rows in 2 columns = 9 rows; reduce swatch height if needed).
- Pixel LUT: more ramps = more LUT entries. `buildLut` cost grows linearly; measure it (AS0).
- QA palette check (`scripts/qa-frames.ts`) uses the palette → follows automatically. Verify.
- `npm run styleboard` for both styles after the change; the user approves the new boards.

### 4.4 Risk

More colors in the pixel style make it look less "8-bit". Mitigation: `8bit-bio` keeps
`shading.steps: 3`, and the new keys are chosen close to the existing hue family. The user approves
the style board before backdrops are built on it.

---

## 5. Backdrop asset kind

### 5.1 Where backdrops live

- Same folders as assets: `styles/_shared/assets/<Name>.tsx` (shared) or `styles/<style>/assets/`
  (style-only). This keeps the existing discovery (`remotion/src/registry/assets.ts`, webpackContext
  regex `^\./[^/]+/assets/[^/]+\.tsx$`), the manifest path regex, and `resolveManifestEntry()`
  (style → shared) unchanged.
- `assets/manifest.json`: `kind` enum grows from `["2d", "3d"]` to `["2d", "3d", "backdrop"]`
  (`remotion/src/schema/manifest.ts`). Every backdrop is registered (CLAUDE.md rule). Tags describe
  the setting (`swamp`, `water`, `outdoor`).
- Shared drawing helpers for scenery go in a new pure module `remotion/src/assets/scenery.ts`
  (next to `draw.ts`).

### 5.2 Definition API (proposal)

```ts
// remotion/src/assets/defineAsset.ts (addition)
export type BackdropEnv = AssetEnv & {
  /** This layer's depth, 0 (subject plane) … 1 (infinitely far). */
  depth: number;
  /** Calm zone in canvas pixels, already moved by this layer's parallax camera. */
  calm: CalmZone;
  /** 0..1 at (x, y): 1 inside the calm zone, fading to 0 at its soft edge. */
  calmAt: (x: number, y: number) => number;
  /** Canvas size, as in DrawFn. `pixel` = palette-snapped afterwards. */
  w: number; h: number; unit: number; pixel: boolean;
  /** Seeded PRNG keyed by (backdrop seed, layer id, key). Never Math.random. */
  rand: (key: string) => number;
};

export type BackdropLayer<P> = {
  id: string;                 // "sky", "far", "mid", "near", "particles"
  name: string;               // Studio label, e.g. "Far reeds"
  depth: number;              // 0..1
  outline?: boolean;          // default false (full-frame layers have no outline)
  draw: (ctx: CanvasRenderingContext2D, p: P, env: BackdropEnv) => void;
};

export type BackdropDef<S extends z.ZodObject> = {
  name: string;               // PascalCase, e.g. "Swamp"
  kind: "backdrop";
  schema: S;                  // global props (density, wind, light angle, seed, …)
  layers: BackdropLayer<z.infer<S>>[];   // far → near order = draw order
  /** Default calm zone (frame fractions). The storyboard can override it. */
  calm: CalmZoneInput;        // { shape: "rect" | "ellipse", x, y, w, h, feather }
};

export const defineBackdrop = <S extends z.ZodObject>(def: BackdropDef<S>) => def;
```

Rules (same as assets, SPEC §4 / §6.2):

- `draw` is a pure function of `(props, env)`. No `Math.random`, no accumulated state, no clocks.
  Randomness only via `env.rand(key)` (built on `random(seed)` from `remotion`) or the seeded noise
  helpers (§5.4).
- Colors only via `env.paint(key, level)`. No hex values. Depth fading only via the helpers in §5.5.
- Drawing space: same as `DrawFn` (canvas pixels; `unit` = canvas px per 270-wide reference px).

### 5.3 Parallax (frame-driven, no CSS transforms)

- Today's 2D camera: `Cam2d = { zoom, focus }` from `camera2d()` (`remotion/src/camera.ts`).
  `PixelCanvas` applies it **inside** the canvas draw via the `WorldCamera` context, never as a CSS
  transform, because CSS scaling blends colors and mixes pixel sizes (CLAUDE.md "Pixel pipeline").
- Per layer: `layerCam = { zoom: 1 + (cam.zoom − 1) · (1 − depth), focus: cam.focus, pan: cam.pan · (1 − depth) }`.
  A new `<Backdrop>` component wraps each layer's `PixelCanvas` in its own `WorldCamera` provider
  with `layerCam`.
- Zoom alone gives weak parallax. Add an optional **pan** to the 2D camera:
  `camera.pan: [[dx0, dy0], [dx1, dy1]]` (frame fractions, eased like zoom), default `[[0,0],[0,0]]`.
  This is a storyboard schema change in `CameraSchema` (`remotion/src/schema/storyboard.ts`) and in
  `camera2d()` / `project()`. Default = no pan, so existing videos do not change.
  Open question Q4: is pan wanted for subjects/labels too, or for backdrops only? Proposal: the
  whole world pans (assets + labels follow through `project()`), backdrops pan less by depth.
- 3D scenes: the backdrop is 2D. Map the 3D camera to a 2D parallax: horizontal offset from the
  camera azimuth around the target, vertical offset from the elevation, zoom from the distance.
  Computed from `autoCamera()` in `remotion/src/scenes/3d/motion.ts` (pure). So an orbit makes the
  scenery slide behind the object.

### 5.4 Ambient motion helpers (`remotion/src/assets/scenery.ts`, all pure)

| Helper                                   | What it does                                                                |
| ---------------------------------------- | --------------------------------------------------------------------------- |
| `noise2(seed, x, y)` / `noise3(seed, x, y, t)` | Seeded value/gradient noise, deterministic, no state. For caustics, fog, water. |
| `fbm(seed, x, y, t, octaves)`            | Layered noise for clouds, fog banks, organic shapes.                         |
| `sway(seed, id, t, amp, freq)`           | Plant/kelp sway angle; phase from `random(seed-id)`.                         |
| `drift(seed, id, t, box, velocity, period)` | Reuse `particleAt()` from `remotion/src/three/adapters/particles.ts` (already seeded, loops by period). |
| `rays(ctx, origin, angle, count, t, …)`  | Light shafts with slow seeded flicker.                                       |
| `caustics(ctx, rect, t, …)`              | Thresholded noise bands for under-water light.                              |

All take `t` in seconds from the frame (`AssetEnv.t`, already slowed in slow-mo scenes). The frame
guard (`npm run check:frame`) and ESLint already cover `styles/` and `remotion/src/`.

### 5.5 Depth through the ramp (readability)

- `depthPaint(paint, key, depth, hazeAmount)` returns how to paint a far layer:
  - **pixel styles:** pick a darker ramp level for far layers (`level −1` at depth ≥ 0.6) and
    **Bayer-dither** between that color and the `haze` color by `depth · hazeAmount`. Each pixel is
    still an exact palette color, so the LUT snap keeps it. (Do NOT use a canvas gradient between
    two ramps: mid colors snap to other ramps; see `drawRadial` in `pixel/patterns.ts`.)
  - **smooth styles:** real alpha blend toward `haze` + optional canvas `filter: blur(px)` scaled by
    depth.
- Backdrop-wide readability props (in the storyboard, §7): `dim` (0–1, darkens all layers),
  `detail` (0–1, the backdrop's own density knob), `haze` (0–1).

### 5.6 Calm zone

- Shape: `{ shape: "rect" | "ellipse", x, y, w, h, feather }` in frame fractions. Default from the
  backdrop definition; override per video and per scene in the storyboard.
- Layers read `env.calmAt(x, y)` and reduce detail (fewer particles, no high-contrast edges) and
  contrast (closer to the base ramp level) where it is 1.
- The **caption band** (bottom 20%, `ui/SafeArea.tsx`) and the label safe area are always treated
  as calm, with lower strength, so captions stay readable on any scenery.
- Validation (§8): warn if a scene's assets (placement `x, y` × `scale`) or label anchors fall
  outside the calm zone.
- Studio preview: `showCalmZone` draws its outline (preview only, never in final renders; same rule
  as `overlays.safeArea`).

### 5.7 The `<Backdrop>` component

- New file `remotion/src/scenes/Backdrop.tsx`. Input: resolved backdrop placement (name, props,
  dim, detail, haze, calm), the scene camera, scene time `t`.
- Renders one `PixelCanvas` per layer (`outline` per layer, default false), far → near, each inside
  its own `WorldCamera` provider (parallax).
- If the backdrop is unknown: magenta box, same as a missing asset (existing behaviour).
- If no backdrop is set: falls back to today's `drawBackground(paint, key, pattern, t)` call, so the
  template's current look is kept (G10).

### 5.8 Performance budget

- Pixel style (`pixelScale` 4): each layer canvas is 270×480 and runs `getImageData` + quantize per
  frame. 5 layers ≈ 5× today's background cost; expected small.
- Smooth style (`pixelScale` 1): each layer is 1080×1920. 5 layers + blur may be expensive.
  Mitigations: merge layers with depth 1 (they never move) into one canvas; skip blur in pixel
  styles; keep `filter: blur` only on far layers.
- Target: full render time grows by ≤ 30% versus today for the same video. Measure in AS0 and AS5.

---

## 6. Asset Studio (Option A: inside Remotion Studio)

### 6.1 What the user gets

Two new Studio folders, both discovered automatically (no registration in code):

- **"asset-studio/assets"**: one composition per 2D/3D asset: `asset-<Name>` (e.g. `asset-Leech`).
- **"asset-studio/backdrops"**: one composition per backdrop: `backdrop-<Name>` (e.g. `backdrop-Swamp`).

Each composition is 1080×1920, 30 fps, about 6 s (enough for ambient loops), and has zod props, so
Studio shows controls in the props panel (the project's existing pattern: zod `<Composition>`
schemas; `InteractivitySchema` is a separate, non-zod system, see §6.4).

### 6.2 Asset view (`asset-<Name>`)

Props:

| Prop          | Type                                   | What it does                                                    |
| ------------- | -------------------------------------- | --------------------------------------------------------------- |
| `style`       | enum of installed styles               | reskin live (`8bit-bio` / `clean-3d`)                            |
| `compare`     | boolean                                | show both styles side by side (two half-width panels)             |
| `props`       | the asset's own zod schema             | every asset prop (length, wriggle, …) as a Studio control         |
| `scale`       | number                                 | zoom on the asset                                                |
| `backdrop`    | backdrop name or `none`                 | preview the asset on a scenery                                   |
| `reference`   | enum of files in `assets/refs/<Name>/`, or `none` | show the reference image in a side panel (preview only) |
| `refOpacity`  | 0–1                                    | optional overlay of the reference on top, for proportions         |
| 2D only: `loop` | seconds                              | time range for `t` (animation preview)                           |
| 3D only: `turntable` | degrees over the composition     | camera orbits the asset                                         |
| 3D only: `cut`, `explode` | 0–1                         | cutaway plane and explode amount (uses existing `Asset3dEnv.explode` and the shared clipping plane) |

The asset's schema → props panel: the composition schema embeds the asset's own zod schema, so the
asset author writes the schema once (in `defineAsset`).

### 6.3 Backdrop view (`backdrop-<Name>`): explore and select layers

Props:

| Prop            | Type                                             | What it does                                                   |
| --------------- | ------------------------------------------------ | -------------------------------------------------------------- |
| `style`, `compare` | as above                                      |                                                                |
| `props`         | the backdrop's zod schema                         | global backdrop props                                          |
| `view`          | `normal` / `exploded` / `solo`                    | normal = final look; exploded = layers spread apart and tilted so the stack is visible; solo = only the selected layer |
| `select`        | enum of the backdrop's layer ids                  | the selected layer: highlighted (others dimmed) and its settings shown |
| `layers`        | record `layerId → { visible, depth, detail }`     | hide/show and tune each layer                                  |
| `pan`, `zoom`   | `[x, y]`, number (or start→end pairs)             | explore the scenery and test parallax                          |
| `showCalmZone`  | boolean                                           | outline the calm zone                                          |
| `calm`          | calm zone shape                                   | move/resize the calm zone                                      |
| `subject`       | asset name or `none`                              | place an asset in the calm zone to judge readability            |
| `labels`        | boolean                                           | show a sample label + caption on top                            |
| `reference`, `refOpacity` | as above                               |                                                                |

Timeline: each layer is wrapped in a `<Sequence name="<layer name>">` so it shows as its own named
row in the Studio timeline (verify row behaviour in AS0). Scrubbing plays the ambient motion.

### 6.4 Studio interactivity (`Interactive.create`): decision in AS0

Remotion 4.0.549 (installed) has Studio interactivity: `Interactive.create({ Component, schema })`
makes a component a selectable timeline item with editable controls. Its `InteractivitySchema` is
**not zod**; the base schema includes `hidden` and `name`, and transform controls (`style.translate`,
`style.scale`, `style.rotate`, `style.opacity`) are added automatically. Studio writes edits back to
the **JSX call site in code**; computed or nested values are read-only. Sources: vendored skill
`.claude/skills/remotion-interactivity/SKILL.md` (version 4.0.549) and Remotion docs
`interactive-create.mdx`, `interactivity-schema.mdx` (v4.0.546, via context7).

Conflicts with this project:

1. Bitreel is **data-driven**: storyboards and backdrop layers come from JSON / definitions, so
   layer instances are computed (loops) → Studio treats them as read-only.
2. Edits are saved to code, not to `storyboard.json` / backdrop presets. `StudioSync.tsx` already
   solves the JSON write-back for zod props.
3. The automatic transform controls are **CSS transforms**. CSS scaling breaks the pixel pipeline
   (blends colors, mixes pixel sizes). Layer offsets must go into the canvas draw instead.

Decision rule for AS0:

- **Baseline (A2): zod props + named Sequences** (§6.2–6.3). Fits the existing architecture.
  Selection = the `select` prop + timeline rows. Write-back through a StudioSync-style writer.
- **Try (A1): `Interactive.create` per layer** in a spike. Adopt it only if (a) clicking a layer
  in the canvas or timeline selects it, (b) per-layer props can be read from data and written back
  to JSON without hand-written literal JSX per backdrop, and (c) the CSS transform controls can be
  hidden or are harmless. If any of these fail, keep A2 and write down why in this file.

### 6.5 Saving tweaks

- Backdrop tuning made in the Asset Studio is saved as a **preset**:
  `styles/_shared/assets/<Name>.presets.json` → `{ "<presetName>": { props, layers, calm } }`.
  Written with `writeStaticFile` like `StudioSync.tsx` does. `writeStaticFile` writes inside the
  Studio public dir, which is `projects/` today (`remotion.config.ts`). So AS0 must check whether a
  path outside `projects/` works. If not, store presets under `projects/_presets/<Name>.json`
  instead. The writer runs in Studio only, never during a render.
- A storyboard references a preset: `backdrop: { name: "Swamp", preset: "dusk", props: {…} }`
  (preset values first, storyboard `props` on top).
- Asset props tweaked in `asset-<Name>` are for exploration; the user copies chosen values into a
  storyboard or asks Claude to change the asset defaults.

### 6.6 `npm run asset <Name> [-- --style x] [-- --frames n]`

New script `scripts/asset-preview.ts` (Node, uses `scripts/lib/remotion.ts` render options, e.g.
`gl: "angle"`). Renders stills of `asset-<Name>` or `backdrop-<Name>`:

- 2D asset: n frames across the loop, each style.
- 3D asset: 8 turntable angles + cut/explode at 0 / 0.5 / 1.
- Backdrop: normal view at 3 times, exploded view, each layer solo, calm zone outline, with a
  sample subject + label.

Output: `assets/preview/<Name>/<style>/*.png` + one contact sheet `assets/preview/<Name>/sheet.png`
(gitignored, like `projects/*/qa/`). The reference image is placed next to the renders on the sheet.
This is Claude's own check before showing the user (Claude reads PNGs with the Read tool).

Determinism check (reuse QA logic): render the mid frame fresh and after earlier frames; flag
> 500 px difference (same threshold as 3D QA).

### 6.7 References

- Location: `assets/refs/<Name>/*.png|jpg|webp`.
- Direction only. Never copy, trace or reproduce art, characters, logos or layouts (CLAUDE.md
  "Original art only").
- Open question Q3: commit references or gitignore them? Proposal: **gitignore `assets/refs/`** by
  default, because references may be third-party images. The user can commit their own art.
- The Studio `reference` prop lists files through a generated index (Node writes
  `assets/refs/index.json`; the bundle cannot list folders at runtime except via webpackContext,
  which also works for images, verify in AS3).

### 6.8 `/asset` skill (`.claude/skills/asset/SKILL.md`)

The written workflow (§9) + asset/backdrop rules + failure modes, like the existing `new-style` and
`scene-3d` skills. Invoked as `/asset <Name> [--backdrop] [--refs <dir>]`.

---

## 7. Storyboard integration

### 7.1 Schema additions (`remotion/src/schema/storyboard.ts`)

Video level (new field, default `null` = today's behaviour):

```jsonc
"backdrop": {
  "name": "Swamp",          // backdrop asset name (manifest kind "backdrop")
  "preset": "",             // "" = none, else a key in <Name>.presets.json
  "props": {},              // backdrop schema props, on top of the preset
  "dim": 0,                 // 0..1
  "detail": 1,              // 0..1
  "haze": 0.5,              // 0..1
  "calm": null              // null = backdrop default, else { shape, x, y, w, h, feather }
}
```

Scene level (new field `backdrop`, default `"inherit"`):

- `"inherit"`: use the video backdrop.
- `"pattern"`: today's template pattern (escape hatch).
- `{ … }`: a full or partial backdrop object (merged over the video backdrop; `name` may change, e.g.
  swamp → inside the skin).

2D camera: optional `camera.pan` (§5.3), default no pan.

zod 4 notes (CLAUDE.md): `.default()` does not parse its value, so defaults must be complete
objects; do not use `.step()`.

### 7.2 Templates

- Replace each direct `drawBackground(...)` call with `<Backdrop>`:
  `TitleHook`, `LabelCallout`, `Exploded2d`, `ZoomIn`, `Particles`, `Outro`, `Scene3d` (all 3D).
- `CrossSection`: the backdrop draws behind the surface band (above `top`); the tissue layers stay
  as they are (they ARE the subject). Open question Q5: should the area above `top` show the backdrop
  instead of the flat `surface` band? Proposal: yes when a backdrop is set.
- Template `pattern` / `background` props remain and are used only when the resolved backdrop is
  `"pattern"` or `null`.
- `Particles` template: its own particles stay; the backdrop adds ambient particles at other depths.

### 7.3 Studio controls

The storyboard `backdrop` object gets Studio controls through the existing zod → props panel path,
and `StudioSync.tsx` saves it to `storyboard.json` like every other prop.

---

## 8. Validation and QA

- `scripts/validate.ts`:
  - error: unknown backdrop name for the style or shared (same lookup as assets, line ~297).
  - error: backdrop `props` fail the backdrop's zod schema.
  - error: unknown preset name.
  - error: a backdrop used as an asset in `scene.assets`, or an asset used as a backdrop.
  - warning: a scene's asset placement or label anchor is outside the calm zone.
  - warning: `label` vs. backdrop contrast inside the label box below a threshold (sampled from the
    QA still, see below), if cheap; else QA only.
- Node mirror: `importAsset()` in `scripts/lib/project.ts` already imports asset modules in Node;
  backdrops use the same path. Calm-zone math is pure and shared (`remotion/src/assets/scenery.ts`).
- `scripts/qa-frames.ts`:
  - existing palette check covers the new keys (pixel styles only; smooth styles skip it).
  - new check: caption band and label boxes keep a minimum luminance contrast against the backdrop.
  - backdrop determinism (mid frame fresh vs. after a run of earlier frames).
- Tests (`node --test` style like `scripts/*.test.ts`): calm-zone math, parallax camera math,
  storyboard defaults (no backdrop = old behaviour), seeded noise is deterministic.
- `npm run check` must pass (frame guard + eslint + tsc + tests + validate).

---

## 9. The workflow (reference → code → preview → approve)

1. **User** drops reference images in `assets/refs/<Name>/` (or gives a path) and says what it is:
   asset (2D or 3D) or backdrop, and for which video/style.
2. **Claude** searches `assets/manifest.json` first (CLAUDE.md rule). If something close exists,
   proposes extending it.
3. **Claude** looks at the references and writes a short breakdown in chat: shapes, layers (for a
   backdrop: which depth layers, what moves, where the calm zone is), palette keys used.
4. **Claude** writes the code: `defineAsset` / `defineAsset3d` / `defineBackdrop` in
   `styles/_shared/assets/<Name>.tsx`, registers it in the manifest.
5. **Claude** runs `npm run asset <Name>` and reads the contact sheet next to the reference.
   Fixes and repeats, **max 3 rounds**, then shows the sheet to the user.
6. **User** opens Studio → "asset-studio" → `asset-<Name>` / `backdrop-<Name>`, scrubs, switches
   style, selects layers, tunes props. Claude keeps editing the file; Studio hot-reloads.
7. **User** approves. Claude saves presets if any, runs `npm run check`, and the asset/backdrop can
   be used in a storyboard.
8. Final video render only after the user's OK (project rule). QA stills are always OK.

Parallel note (from `.context/agents/summary.md`): new assets and backdrops are "safe in parallel"
if each session only adds new files + manifest entries. Schema / template / palette work (AS1, AS2,
AS4) must be sequential or in a git worktree.

---

## 10. Phases and acceptance

Build phase by phase. After each phase: run its acceptance checks, report, wait for the user's "go"
(same rule as SPEC §13).

### AS0: Spike + measurements (no product code kept unless it passes)

- Spike `Interactive.create` per layer (§6.4 decision rule) on a throwaway 2-layer backdrop.
- Check: named `<Sequence>` rows per layer in the Studio timeline; `writeStaticFile` target path for
  presets outside `projects/`; webpackContext for reference images.
- Measure: render time of one 2D scene with 1 vs 5 full-frame `PixelCanvas` layers in both styles;
  `buildLut` time with 17 keys.
- **Accept:** a written decision (A1 or A2) with reasons, and the numbers, appended to this file.

### AS1: Palette extension

- §4.3 changes for both styles; docs and skills updated.
- **Accept:** `npm run check` green; `npm run styleboard 8bit-bio` and `clean-3d` show the new
  ramps; all existing projects' QA stills unchanged (no backdrop yet); user approves both boards.

### AS2: Backdrop runtime

- `defineBackdrop`, `BackdropEnv`, `<Backdrop>`, parallax cameras, `scenery.ts` helpers,
  `depthPaint`, calm zone, manifest `kind: "backdrop"`, optional `camera.pan`.
- A minimal test backdrop `TestLayers` (4 flat colored layers with numbers) in `template-gallery`.
- **Accept:** `npm run check` green (new tests included); determinism check passes; parallax visible
  in QA stills at zoom start vs. end; existing projects render unchanged.

### AS3: Asset Studio

- Studio folders, `asset-<Name>` and `backdrop-<Name>` compositions (§6.2–6.3), reference panel,
  presets writer, `npm run asset`, `/asset` skill.
- **Accept:** every existing asset (Arm, Drill, Hand, Jaw, Leech, Motor, Nerve, Planetary, Tooth)
  opens in `asset-<Name>` in both styles; `npm run asset Leech` writes a contact sheet; `TestLayers`
  can be explored (view modes, select, hide, pan/zoom, calm zone); user tries it in Studio.

### AS4: Storyboard + templates + validation

- §7 schema fields, template changes, §8 validation and QA checks, docs (`CLAUDE.md` new section,
  `README.md` scripts table).
- **Accept:** `npm run check` green; a storyboard with `backdrop: null` renders identically to
  before (pixel diff on QA stills = 0); a storyboard with `TestLayers` shows it in every template.

### AS5: Sample sceneries

Three backdrops, one per existing video, built with the §9 workflow (references from the user if
available):

| Backdrop       | Video                              | Layers (draft)                                                      |
| -------------- | ---------------------------------- | ------------------------------------------------------------------- |
| `Swamp`        | `how-leeches-work`                 | sky + haze, far tree line, mid water surface with caustics, near reeds (sway), floating particles, god rays (`glow`) |
| `BodyInterior` | `how-the-funny-bone-works`         | dark tissue far wall, mid blood vessels (slow pulse), near cells/fibres drifting, soft `glow` |
| `Workshop`     | `whats-inside-a-cordless-drill`    | far wall + tool board silhouettes, mid workbench (`wood`), near dust motes in a lamp cone (`glow`) |

Open question Q2: also `DeepSea` and `Lab` now, or later? Proposal: later, after the first three are
approved.

- **Accept:** each backdrop passes `npm run asset` + determinism; user approves each in the Asset
  Studio; QA stills of the three videos with their backdrop pass the palette + contrast checks; render
  time grows ≤ 30%. Final MP4 renders only after the user's OK.

---

## 11. Option B (future reference, NOT in scope): custom "scenery lab" page

Kept because the user asked to keep it. Build it only if Option A feels too limited for exploring.

### 11.1 Idea

A small local web page (separate dev server, e.g. Vite) that embeds the same backdrop/asset
compositions with `@remotion/player` (`<Player component durationInFrames compositionWidth
compositionHeight fps controls />`, see `.claude/skills/remotion-saas/player.md`). The Player runs
the same React code as the render, so the picture matches the final video.

### 11.2 Layout

```
┌──────────────┬───────────────────────────┬──────────────┐
│ LAYERS       │                           │ PROPS        │
│ ▣ near reeds │      [ player canvas ]    │ density  ▭▭▭ │
│ ▣ particles  │   drag = pan              │ sway     ▭▭  │
│ ▣ mid water  │   scroll = zoom           │ color  flora │
│ ▢ far sky    │   click = select layer    │ speed    ▭   │
│ ◌ calm zone  │                           │              │
│ 👁 solo 🔒    │  [normal|exploded 3D]     │ [save]       │
├──────────────┴───────────────────────────┴──────────────┤
│ ◀ ▶  timeline scrub ───────●──────────   style: 8bit-bio │
└──────────────────────────────────────────────────────────┘
```

### 11.3 What it adds over Option A

- Click on the canvas to select a layer (hit-test on each layer canvas's alpha at the click point).
- Drag to pan, scroll to zoom, free exploration (not only sliders).
- A real 3D exploded view: layers as tilted planes (CSS 3D or R3F) with depth spacing.
- Hide / solo / lock per layer; drag the calm zone handles directly.
- A save button that writes presets (`<Name>.presets.json`) through a local dev endpoint.

### 11.4 Cost and risks

- A second app to build and maintain: about 1–2 days of extra work.
- Must pin `@remotion/player` to the same version as `remotion` (4.0.549).
- Must load the same style registry, fonts and `delayRender` handling as the bundle.
- Must never ship into the render path. It is a dev tool only.
- Reuse: the A2 data model (props, layers record, presets) works unchanged, so Option A work is
  not wasted if Option B is built later.

---

## 12. Future items (not in this spec)

- True 3D environments for 3D scenes (ground plane, fog, instanced plants) instead of a 2D backdrop.
- More backdrops: `DeepSea`, `Lab`, `Space`, `Cave`, `Kitchen`.
- Backdrop transitions between scenes (cross-fade layers by depth, e.g. swamp → inside the skin).
- Per-backdrop audio ambience (ElevenLabs SFX bed keyed to the backdrop) via `scripts/audio.ts`.

---

## 13. Open questions (answer before or during the named phase)

| #  | Question                                                                 | Proposal                                  | Phase |
| -- | ------------------------------------------------------------------------ | ----------------------------------------- | ----- |
| Q1 | Final list of new palette keys                                           | `sky, flora, ground, wood, haze, glow` (+ maybe `stone, glass, deep`) | AS1 |
| Q2 | Which sample backdrops now                                               | `Swamp`, `BodyInterior`, `Workshop`; others later | AS5 |
| Q3 | Commit reference images?                                                 | gitignore `assets/refs/` by default        | AS3 |
| Q4 | Camera pan: whole world or backdrop only?                                | whole world; backdrop pans less by depth   | AS2 |
| Q5 | `crossSection`: backdrop above `top` instead of the flat surface band?   | yes when a backdrop is set                 | AS4 |
| Q6 | A1 (`Interactive.create`) or A2 (zod props + named Sequences)?           | **decided: A2** (§15.1)                    | AS0 |

---

## 14. Repo notes at the time of writing

- `SPEC.md` was moved by the user from the repo root to `.context/project-management/SPEC.md`.
  `CLAUDE.md` and `README.md` point to the new path.
- `.gitignore` ignores only `.context/agents/` (large session transcripts with local paths).
  `.context/project-management/` and `.context/docs/` are tracked, so a fresh clone has the specs.

---

## 15. AS0 results (2026-12-08)

The spike code was throwaway and was deleted after the measurements: `remotion/src/spike/As0Spike.tsx`,
a temporary "spike" folder in `Root.tsx`, `scripts/spike-as0.ts` and a test image in
`assets/refs/_spike/`. No product code was kept. Studio was driven headless with Playwright
(the Chrome extension was not connected), on Remotion 4.0.549, Apple M4 Pro, 12 cores.

### 15.1 Decision Q6: **A2** (zod props + named Sequences + `select` prop)

What was tested: one composition with 3 modes. `a2` = each layer in a plain `<Sequence name>`
rendered from a data array with `.map()`. `a1-literal` = `Interactive.create()` layer component,
two literal JSX call sites. `a1-data` = the same component rendered from a data array with `.map()`.

Observed in Studio:

1. **A plain `<Sequence>` is already an interactive Studio item in 4.0.549.** Selecting its row
   opens a panel with "Playback rate", Transform (Origin, Offset, Scale, Rotation, Opacity),
   Background, Border, Crop, Effects. So A2 gets selection and named rows without `Interactive.create`.
2. **One call site = one timeline row.** Layers rendered by `.map()` from data merge into ONE row:
   "Far (data) +1", and the panel says "2 instances". This is true for both `<Sequence>` (A2) and
   `Interactive.create` (A1). Only literal JSX call sites (`a1-literal`) get one row per layer
   ("Sky (literal)", "Reeds (literal)").
3. **Data-driven values are read-only.** In `a1-data` the custom control "Layer index" is grey
   (not editable), because the value comes from data, not from a literal at the call site. In
   `a1-literal` the same control is editable (blue), and edits are written to the JSX source.
4. **Canvas click does not select a layer.** All layers are full-frame, so a click in the preview
   hits the topmost DOM item: it selected the inner `<AbsoluteFill>` of the top `PixelCanvas`, never
   a far layer.
5. **Transform controls are always shown** (on `<Sequence>`, `<AbsoluteFill>` and `Interactive.create`
   items). They are CSS transforms. There is no option to hide them. If the user changes Scale on a
   pixel layer, CSS scaling blends colors and mixes pixel sizes (CLAUDE.md "Pixel pipeline").

A1 decision rule (§6.4) result:
- (a) click selects a layer: **fails** on the canvas; works in the timeline only for literal call sites.
- (b) per-layer props read from data and written back to JSON without literal JSX per backdrop:
  **fails** (data-driven values are read-only; edits go to code, not JSON).
- (c) CSS transform controls hidden or harmless: **fails** (cannot be hidden; harmful if used).

So: **A2**. Consequences for §6.3:
- The `<Backdrop>` component renders layers with `.map()`, so the timeline shows ONE backdrop row
  with "+N", not one row per layer. Per-layer selection is the **`select` prop** (enum of layer ids)
  together with `view: "solo" | "exploded"`. Per-layer tuning is the **`layers` record prop**.
  Both are zod props in the props panel and are saved by a StudioSync-style writer.
- Name the backdrop's `<Sequence>` (e.g. "Backdrop: Swamp") so the row is readable.
- The `/asset` skill and `CLAUDE.md` must say: do not use Studio's Transform controls on backdrop
  layers or `PixelCanvas` items. Use the zod props (`pan`, `zoom`, layer `depth`) instead.
- Option B (§11) stays the path if click-to-select on the canvas becomes a hard requirement.

### 15.2 Presets path (§6.5): `projects/_presets/<Name>.json`

Source: `node_modules/@remotion/studio-server/dist/routes.js`, `handleAddAsset` (the endpoint behind
`writeStaticFile`). It joins `filePath` to the public dir, rejects any path whose relative form
starts with `..` ("Not allowed to write to …"), and opens the file with
`openFileForWritingWithoutSymlinks`, so a symlink out of `projects/` is also rejected.
Therefore `styles/_shared/assets/<Name>.presets.json` is **not writable** from Studio.

Decision: presets live in `projects/_presets/<Name>.json`. Notes for AS3:
- `projects/_presets/` has no `storyboard.json`, so project discovery (`registry/projects.ts`,
  `scripts/lib/project.ts`) must skip it. Verify both, and that `validate` does not warn on it.
- A render bundle's public dir contains only `projects/<slug>` (`publicDirFor` in
  `scripts/lib/remotion.ts`). So the bundle must **import** presets at build time (webpackContext over
  `projects/_presets/*.json`), not load them with `staticFile()`.

### 15.3 Reference images (§6.7): webpackContext works

`import.meta.webpackContext("../../../assets/refs", { recursive: true, regExp: /\.(png|jpe?g|webp)$/ })`
listed `./_spike/ref.png`. The key list worked as a zod enum in the props panel, and
`<Img src={ctx(key)}>` showed the image in Studio. Remotion's bundler config has an asset rule for
`png|jpg|jpeg|webp|…` (`@remotion/bundler/dist/shared-bundler-config.js`). So `assets/refs/index.json`
(Node-generated index) is **not needed**. Note: every file under `assets/refs/` is emitted into every
bundle, render bundles included. Keep references small, or gate the Asset Studio folder later if
bundle size becomes a problem.

### 15.4 Measurements

Test layer: a banded wave fill + 80 seeded ellipses drifting with `t`, `outline: false`, i.e. a
representative scenery layer. Each run renders 90 frames of 1080×1920 h264 with `renderMedia`.

| Style      | Layers | concurrency default (12 cores) | concurrency 1        |
| ---------- | ------ | ------------------------------ | -------------------- |
| `8bit-bio` | 1      | 1.66 s (18.4 ms/frame)         | 4.61 s (51.2 ms/frame) |
| `8bit-bio` | 3      | —                              | 4.60 s (51.1 ms/frame) |
| `8bit-bio` | 5      | 1.37 s (15.2 ms/frame)         | 4.59 s (51.0 ms/frame) |
| `clean-3d` | 1      | 1.36 s (15.1 ms/frame)         | 4.59 s (51.0 ms/frame) |
| `clean-3d` | 3      | —                              | 4.62 s (51.3 ms/frame) |
| `clean-3d` | 5      | 1.52 s (16.9 ms/frame)         | 4.63 s (51.5 ms/frame) |

- Frame time is flat at ~51 ms/frame at concurrency 1 for 1, 3 and 5 layers, in both styles. The
  per-frame cost is bound by frame capture (screenshot + encode), not by canvas drawing. The
  default-concurrency numbers are within run-to-run noise.
- `postprocess()` (palette snap + dither, no outline) on one 270×480 layer in Node: **0.23 ms**.
  So 5 pixel-style layers add about 1 ms to a ~51 ms frame.
- `buildLut()` (one-time per palette, cached by palette string): 11 keys = 32 colors (8bit-bio,
  3 steps, some ramp colors coincide) 3.5 ms; 17 keys = 50 colors 3.8 ms. clean-3d (5 steps):
  56 colors 9.5 ms → 86 colors 5.4 ms (noise; the loop is 32768 × colors). Negligible either way.
- The 17-key palette in this test used synthetic colors on swapped keys, because `closedPalette()`
  only reads `PALETTE_KEYS`. Real numbers come in AS1.

Conclusion: the §5.8 mitigations (merge depth-1 layers, skip blur) are **not needed up front**.
5 layers per backdrop is within budget. Re-measure on a full video in AS5 (≤ 30% target), because
smooth-style `filter: blur` was not part of this test.

### 15.5 Spec changes implied (apply in the named phase)

| Section | Change | Phase |
| ------- | ------ | ----- |
| §6.3 | Timeline: one backdrop row ("+N"), not one row per layer; selection via `select` prop | AS3 |
| §6.4 | Q6 decided: A2 | — |
| §6.5 | Presets in `projects/_presets/<Name>.json`, bundled via webpackContext | AS3 |
| §6.7 | No `assets/refs/index.json`; use webpackContext directly | AS3 |
| §5.8 | No up-front layer merging; re-measure blur in AS5 | AS5 |
| skill / CLAUDE.md | Warn: Studio Transform controls are CSS, never use them on pixel layers | AS3 |
