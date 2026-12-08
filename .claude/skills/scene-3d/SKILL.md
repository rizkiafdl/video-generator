---
name: scene-3d
description: Build, tune or debug a Bitreel 3D scene (cutaway3d, exploded3d, orbitReveal, physicsDrop) — 3D assets, label anchors, the auto/Theatre.js camera, Rapier physics bakes, and the pixel look. Use when a storyboard needs a 3D scene, when a 3D asset is missing, when a 3D label points at the wrong place, when the user wants to move a 3D camera, or when Studio shows the magenta PHYSICS badge.
---

# 3D scenes (SPEC §8, §9, Phase 4)

Every pixel is a pure function of the frame (SPEC §4). In 3D that means: no `useFrame`,
no clocks, no physics at render time. Camera pose, cut plane, explode amount, gear
angles and body poses are all computed from the scene-local frame.

## 1. Pieces

| Piece | File | What |
| --- | --- | --- |
| Templates | `remotion/src/scenes/3d/` | `Scene3dShell` (backdrop + `ThreeStage` + headline + projected labels) and the 4 templates |
| Motion (pure) | `scenes/3d/motion.ts` | `progressAt`, `cutAt`, `explodeAt`, `spinAt`, `autoCamera`, `defaultPath`, `anchorWorld` |
| Camera math (pure) | `three/camera3d.ts` | `poseOnPath`, `lookQuaternion`, `projectPoint` (3D → frame fractions) |
| Stage | `three/ThreeStage.tsx` | `ThreeCanvas` at 1/`postfx3d.pixelate` dpr, palette materials, `Solid`, `Whole` |
| Materials | `three/materials.ts` | toon ramp shader (exact palette colors, Bayer-dithered bands), outline hull, cut plane |
| Geometry | `three/geometry.ts` | cached `box`, `cyl`, `ball`, `torus`, `pipe`, `gear`, `ringGear`, `slab` |
| Theatre.js | `three/adapters/theatre.tsx` (bundle), `theatre-core.ts` (shared with Node) | camera mode `"theatre"` |
| Physics | `three/adapters/physics.ts`, `scripts/bake-physics.ts`, `registry/physics.ts` | Rapier bake + playback |
| Node mirror | `scripts/lib/scene3d.ts` | label positions / camera for validate + QA |

## 2. 3D assets

`defineAsset3d({ name, kind: "3d", schema, Component })` in `styles/_shared/assets/` (or a
style folder). `Component` receives `{ p, env: { t, explode } }` and returns R3F groups of
`<Solid geometry color />`. Rules:

- Colors are palette keys only (`zPaletteKey`). Never a hex value or a three.js material.
- Pure function of `(p, env)`: rotation = `env.t * speed * 2π`; explode offsets = `k * env.explode`.
- Shell parts are clipped by a cutaway; wrap inner parts in `<Whole>` (or `cut={false}`) so
  they stay whole when the shell opens.
- Scale: the default cameras frame about 3 units wide (9:16). Check with QA, then set
  `scale` / `at` in the storyboard rather than changing the asset.
- Document label anchors (local units) and explode directions in the module comment.
- Register in `assets/manifest.json` with `"kind": "3d"` and every prop documented.

Existing: `Drill` (side view, chuck → +x, power path battery → motor → planetary → clutch →
chuck), `Planetary` (axis z; teeth 12/18/48, carrier 5× slower, teeth mesh at every frame),
`Motor` (brushless inrunner, axis y; lit coil phase steps ahead of the magnets).

## 3. Storyboard

```jsonc
{
  "renderer": "3d", "template": "exploded3d",
  "assets": [{ "name": "Motor", "scale": 0.8, "at": [0, 0.45, 0], "turn": [0, 0, 0] }],
  "labels": [{ "text": "COILS", "anchor3d": [0, 0.2, 0.64], "on": 0, "explode": [0, 0, 0], "atWord": 8 }],
  "camera": { "mode": "auto", "path": [] },
  "props": { "amount": 0.9, "explodeAt": [0.05, 0.35], "headline": "", "spin": 0 }
}
```

- `at` / `turn` (degrees) place a 3D asset; `x` / `y` are ignored in 3D.
- Labels: `anchor3d` in the local units of asset `on`; `explode` = how far the anchor moves
  at full explode. The label hides when its point is behind the camera.
- Camera: `path` keys `{ at: 0–1, position, target, fov }` override the template default.
  `camera.zoom` does nothing in 3D (validate warns).
- Template props: `cutaway3d` `axis`, `cut` [from, to] (the + side of the axis beyond the
  offset is removed), `cutAt`; `exploded3d` `amount`, `explodeAt`; `orbitReveal` `orbit`,
  `startAngle`, `radius`, `height`, `target`, `fov`; `physicsDrop` `seed`, `groups`, `tray`,
  `floor`, `gravity`, `bounce`, `delay`. All: `background`, `pattern`, `light`, `headline`, `sub`, `spin`.

## 4. Theatre.js camera

1. Set the scene's `"camera": { "mode": "theatre" }`.
2. `npm run studio`, open the project, move the playhead into the scene. The Theatre panel
   appears; sheet = scene id, object = `Camera` (`position`, `target`, `fov`). Its defaults
   are the auto camera's first pose.
3. Drag values or add keyframes (sequence time = seconds into the scene; default length 10 s).
4. Click the toolbar save icon ("Save camera"). It writes `projects/<slug>/theatre/state.json`.
   Studio reloads the bundle; render, validate and QA read the same file.

Claude may edit `theatre/state.json` directly (static values live in
`sheetsById.<sceneId>.staticOverrides.byObject.Camera`). Scripted edit in Studio:
`window.__bitreelTheatre.cameras.get("<slug>/<sceneId>")` + `studio.transaction(({set}) => set(cam.props.position, {...}))`, then `window.__bitreelTheatre.save()`.

If Theatre shows a "browser state differs from file" prompt, choose the file (the repo is
the source of truth).

## 5. Physics

```bash
npm run bake <slug> [sceneId] [--force]
```

Rapier runs here, once: seeded start poses (`initialBodies`), 4 substeps per frame, the
start pose held for `delay`, at least 6 s + 1 s margin. Output
`projects/<slug>/physics/<sceneId>.json` (commit it). The file stores a hash of the inputs:
change `groups`, `seed`, `tray`, `gravity`, `bounce`, `delay` or fps → it is stale. Stale or
missing: Studio shows a magenta PHYSICS badge and bodies stay at the start pose;
`validate` warns, `--strict` / `npm run storyboard` errors. Playback (`bodyAt`) blends the
two nearest baked frames, so slow-mo stays smooth.

## 6. Check

- `npm run validate <slug>`: 3D label layout (projected at the last frame, Theatre included),
  asset kind vs renderer, bake status.
- `npm run qa <slug> [sceneId]`: stills + contact sheets; for 3D scenes also a determinism
  check (mid frame rendered fresh vs after a run of earlier frames; > 500 px different = fail).
- Backward scrubbing: Remotion sorts render frames, so check it in Studio with
  `window.remotion_setFrame(frame, "<slug>", 0)` forward, backward and as a jump, and compare
  screenshots (done for the drill's `physicsDrop` in Phase 4: identical).

## 7. Failure modes

| Symptom | Cause / fix |
| --- | --- |
| Magenta cube | asset missing, or a 2D asset in a 3D scene (validate errors) |
| Label in the wrong place | anchor is in the asset's local units, before `at`/`turn`/`scale`; check `on` |
| Inner parts sliced in a cutaway | wrap them in `<Whole>` |
| Colors off-palette | something bypassed `Solid` (a drei mesh or `meshStandardMaterial`) |
| Theatre camera ignored | `camera.mode` is not `"theatre"`, or the scene is 2D (Theatre drives 3D scenes only) |
| Bodies frozen at the top | bake missing/stale: `npm run bake <slug>` |
