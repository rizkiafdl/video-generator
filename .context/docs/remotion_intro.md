# Remotion intro — how it works and what this repo owns

Purpose: explain how Remotion works, and which parts live in this repo versus in
the Remotion npm packages. Written for future sessions and for the user.

Versions at time of writing (2026-12-08): all `remotion` and `@remotion/*`
packages pinned to `4.0.549` in `package.json`.

## Short answer

The editor UI (Remotion Studio) is **not** in this repo. It comes from npm
packages: `@remotion/studio`, `@remotion/studio-server`, `@remotion/studio-shared`
and `@remotion/cli`. This repo holds only the **video content** that Studio
shows (compositions, scenes, styles, schemas) plus one custom bridge
(`StudioSync.tsx`) that saves Studio prop edits back to disk.

If you want to read the Studio UI source: `node_modules/@remotion/studio`, or the
`remotion-dev/remotion` GitHub repo under `packages/studio`.

## How Remotion works

1. **A video is a React component.** Remotion calls the component once per
   frame. The component reads the frame number with `useCurrentFrame()` and
   returns what that frame looks like (DOM, canvas, SVG, WebGL).
2. **A composition = component + metadata.** `<Composition>` registers a
   component with an `id`, `width`, `height`, `fps`, `durationInFrames` and
   props (optionally validated by a zod `schema`). Studio lists every registered
   composition. `calculateMetadata` can compute duration/size from the props at
   load time.
3. **Rendering = screenshots.** The bundler (`@remotion/bundler`) bundles the
   code. The renderer (`@remotion/renderer`) opens the bundle in headless Chrome
   and takes a screenshot of each frame. It renders frames **in parallel, in
   several browser tabs, and out of order**. ffmpeg then joins the frames into a
   video and adds the audio.
4. **Consequence: the frame-driven rule.** Because frames render out of order in
   separate tabs, frame N must depend only on N and the props. Anything that
   keeps state across frames breaks: `useFrame()` (R3F), `requestAnimationFrame`,
   `+=` accumulators, `Date.now()`, unseeded `Math.random()`, self-playing
   timelines. See `CLAUDE.md` "Frame-driven rule" and SPEC §4. Studio scrubbing
   jumps between frames too, so the same rule makes Studio preview correct.
5. **Studio = a dev server + a player.** `npm run studio` runs
   `remotion studio remotion/src/index.ts`. It bundles the code, serves it on
   localhost, and shows a composition list, a timeline, a frame scrubber and a
   props panel. The props panel is generated from the composition's zod schema
   (with `@remotion/zod-types` for colors, etc.).

## Bundler note

This repo uses **rspack**, not webpack:
- CLI / Studio: `Config.setRspack(true)` in `remotion.config.ts`.
- Node scripts: `bundle({ rspack: true, ... })` in `scripts/lib/remotion.ts`.

The registry code still uses `import.meta.webpackContext` (rspack supports it).
Keep `remotion.config.ts` and `scripts/lib/remotion.ts` in sync: the config file
applies to the CLI only, and the Node APIs ignore it.

## What this repo adds on top of Remotion

| Repo file | Role |
| --- | --- |
| `remotion/src/index.ts` | Entry point. Calls `registerRoot(RemotionRoot)`. |
| `remotion/src/Root.tsx` | Registers one `<Composition>` per valid `projects/<slug>/storyboard.json` (folder "projects"), `invalid-<dir>` for storyboards that fail the schema, thumbnails, and the style card. `calculateMetadata` computes the duration from VO word timestamps via `buildTimeline()`. |
| `remotion/src/Bitreel.tsx` | The main video component. Draws the scenes from the storyboard. Also `Cover` (thumbnail) and `InvalidStoryboard`. |
| `remotion/src/StudioSync.tsx` | Custom code. When props are edited in Studio, it writes them back to `projects/<slug>/storyboard.json` with `writeStaticFile` (debounced). Remotion does not do this by default. |
| `remotion/src/schema/` | zod schemas. Studio uses them to build the props panel. |
| `remotion/src/registry/` | Discovers styles, assets, projects and audio at bundle time with `import.meta.webpackContext`, so new files need no code registration. |
| `remotion.config.ts` | CLI options: entry point, public dir = `projects/`, rspack, GL renderer `angle`, JPEG frames. |
| `scripts/render.ts`, `scripts/thumb.ts`, `scripts/qa-frames.ts`, … | Node scripts that call `@remotion/bundler` + `@remotion/renderer` directly (no CLI), via helpers in `scripts/lib/remotion.ts`. |

## The split, in one view

- **Remotion (npm):** Studio UI, timeline, props panel, bundler, headless-Chrome
  renderer, `<Composition>`, `useCurrentFrame()`, `interpolate()`, `spring()`,
  `<Sequence>`, `<Audio>`, `delayRender()`.
- **This repo:** what the compositions are, what each frame draws, the styles,
  the schemas, and the StudioSync bridge that persists Studio edits.

## Why `projects/` is the public dir

`Config.setPublicDir("projects")` does two things:
- `staticFile("<slug>/audio/...")` resolves to files under `projects/`, so audio
  and other render inputs load without copying.
- `writeStaticFile` (used by `StudioSync.tsx` and the Theatre.js save) writes
  under `projects/`, so Studio edits land in `projects/<slug>/storyboard.json`.

Studio's "Can't save default props" notice is expected: the props come from
JSON, not from inline JSX in `Root.tsx`. StudioSync handles the save instead.
