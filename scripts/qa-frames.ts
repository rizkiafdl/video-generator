/**
 * npm run qa <slug> [sceneId] [-- --style <name>]   (used by the /visual-qa skill, SPEC §10)
 *
 * `--style` previews the storyboard in another installed style (file not
 * changed); stills then go to projects/<slug>/qa/<style>/.
 *
 * Renders key frames per scene (start, each label's atWord, end) to
 * projects/<slug>/qa/, builds one contact sheet per scene with the safe-area
 * lines drawn on, and runs automatic checks:
 *   - blank: one color covers > 97% of the frame (failed load / empty scene)
 *   - palette: < 97% of pixels are in the scene's closed palette (pixel
 *     styles only: smooth styles antialias, so they are not palette-exact)
 *   - labels: pushed by / overflowing the safe area, overlapping each other
 *     (3D labels: projected through the scene camera at the label's frame)
 *   - determinism (3D scenes, SPEC §4): the middle frame rendered fresh and
 *     after a run of earlier frames in one tab must be pixel-identical.
 *     (Remotion sorts the frames of a run, so backward scrubbing is checked
 *     in Studio instead: see .claude/skills/scene-3d/SKILL.md.)
 * Writes qa/report.json and prints a summary. Exit 1 only if rendering fails.
 */
import {
  openBrowser,
  renderFrames,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  mergeTokens,
  parseColor,
  resolveStyle,
} from "../remotion/src/style/resolve";
import { wordFrame } from "../remotion/src/timing";
import { CAPTION_BAND, labelTypeFrames, SAFE } from "../remotion/src/ui/layout";
import {
  loadStoryboardAs,
  loadStyles,
  parseCli,
  projectTimeline,
} from "./lib/project";
import { bundleProject, chromiumOptions, ROOT } from "./lib/remotion";
import { is3d } from "../remotion/src/scenes/3d/motion";
import { loadTheatreCams } from "./lib/scene3d";
import { sceneLabelLayouts, validateAll } from "./validate";

const BLANK_MAX = 0.97;
const PALETTE_MIN = 0.97;
const COLOR_TOLERANCE = 12; // sum of |ΔR|+|ΔG|+|ΔB|
const TILE = { w: 360, h: 640 };

const cli = parseCli(process.argv.slice(2));
const [slug, onlyScene] = cli.pos;
const styleFlag = cli.str("style");
if (!slug) {
  console.error("usage: npm run qa <slug> [sceneId] [-- --style <name>]");
  process.exit(2);
}

const validation = await validateAll([slug]);
if (validation.errors.length) {
  for (const e of validation.errors) console.error(`✗ ${e}`);
  process.exit(1);
}

const sb = loadStoryboardAs(slug, styleFlag);
const styles = loadStyles();
const kit = styles[sb.style].ui.kit;
const timeline = projectTimeline(sb, styles[sb.style]);
const theatre = await loadTheatreCams(sb, resolveStyle(styles[sb.style]).ease);
const SCRUB = 6;
/** Chrome text compositing can differ by a few dozen pixels between tabs; motion differs by thousands. */
const DETERMINISM_MAX_PX = 500;
const qaDir = path.join(
  ROOT,
  "projects",
  slug,
  "qa",
  ...(styleFlag ? [styleFlag] : []),
);
fs.mkdirSync(qaDir, { recursive: true });

type Shot = { sceneIndex: number; frame: number; tag: string; file: string };
const shots: Shot[] = [];
sb.scenes.forEach((scene, i) => {
  if (onlyScene && scene.id !== onlyScene) return;
  const t = timeline.scenes[i];
  const last = t.durationInFrames - 1;
  const local = [
    { f: Math.min(3, last), tag: "start" },
    ...scene.labels.map((l, li) => ({
      f: Math.min(
        wordFrame(t, l.atWord) + labelTypeFrames(l.text, l.sub, kit),
        last,
      ),
      tag: `label${li}`,
    })),
    { f: Math.max(0, last - 1), tag: "end" },
  ];
  const seen = new Set<number>();
  for (const { f, tag } of local) {
    if (seen.has(f)) continue;
    seen.add(f);
    const frame = t.from + f;
    shots.push({
      sceneIndex: i,
      frame,
      tag,
      file: path.join(
        qaDir,
        `${scene.id}_f${String(frame).padStart(4, "0")}_${tag}.png`,
      ),
    });
  }
});
if (shots.length === 0) {
  console.error(`No scene "${onlyScene}" in ${slug}`);
  process.exit(2);
}

// Clear stale stills of the scenes being checked.
const ids = new Set(shots.map((s) => sb.scenes[s.sceneIndex].id));
for (const f of fs.readdirSync(qaDir))
  if (ids.has(f.split("_")[0])) fs.rmSync(path.join(qaDir, f));

const inputProps = { ...sb, overlays: { ...sb.overlays, safeArea: false } };
const serveUrl = await bundleProject(slug);
const browser = await openBrowser("chrome", { chromiumOptions });
const composition = await selectComposition({
  serveUrl,
  id: slug,
  inputProps,
  puppeteerInstance: browser,
});
for (const [n, s] of shots.entries()) {
  process.stdout.write(`\rstill ${n + 1}/${shots.length}   `);
  await renderStill({
    composition,
    serveUrl,
    frame: s.frame,
    output: s.file,
    imageFormat: "png",
    inputProps,
    puppeteerInstance: browser,
  });
}
process.stdout.write("\n");

/** Decoded RGB pixels (PNG bytes can differ for equal pixels). */
const decode = (png: Buffer) => {
  const res = spawnSync(
    "ffmpeg",
    ["-v", "error", "-i", "pipe:0", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
    { input: png, maxBuffer: 64 * 1024 * 1024 },
  );
  if (res.status !== 0) throw new Error(`ffmpeg: ${res.stderr}`);
  return res.stdout;
};

const pixelsDiffer = (a: Buffer, b: Buffer) => {
  let n = 0;
  for (let i = 0; i < a.length; i += 3)
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  return n;
};

/** One tab renders `frames` in order; returns the pixels of `target`. */
const renderRun = async (frames: number[], target: number) => {
  let px = Buffer.alloc(0);
  await renderFrames({
    composition,
    serveUrl,
    inputProps,
    frames,
    concurrency: 1,
    outputDir: null,
    imageFormat: "png",
    puppeteerInstance: browser,
    onStart: () => undefined,
    onFrameUpdate: () => undefined,
    onFrameBuffer: (buf, frame) => {
      if (frame === target) px = decode(buf);
    },
  });
  return px;
};

const determinism = new Map<string, string[]>();
for (const id of new Set(shots.map((s) => sb.scenes[s.sceneIndex].id))) {
  const i = sb.scenes.findIndex((s) => s.id === id);
  if (!is3d(sb.scenes[i])) continue;
  const t = timeline.scenes[i];
  const mid = t.from + Math.floor(t.durationInFrames / 2);
  const first = Math.max(t.from, mid - SCRUB);
  process.stdout.write(`determinism ${id}…\r`);
  const fresh = await renderRun([mid], mid);
  const fwd = await renderRun(
    Array.from({ length: mid - first + 1 }, (_, k) => first + k),
    mid,
  );
  const n = pixelsDiffer(fresh, fwd);
  determinism.set(
    id,
    n > DETERMINISM_MAX_PX
      ? [
          `f${mid}: ${n} px differ after a forward run (state carried between frames?)`,
        ]
      : [],
  );
}
await browser.close({ silent: true });

/** Decodes a PNG at 1/4 size (nearest neighbour keeps exact colors) via ffmpeg. */
const pixels = (file: string) => {
  const res = spawnSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-i",
      file,
      "-vf",
      "scale=iw/4:ih/4:flags=neighbor",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-",
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  if (res.status !== 0)
    throw new Error(`ffmpeg failed on ${file}: ${res.stderr}`);
  return res.stdout;
};

const analyse = (file: string, palette: [number, number, number][]) => {
  const px = pixels(file);
  const n = px.length / 3;
  const counts = new Map<number, number>();
  let inPalette = 0;
  for (let i = 0; i < px.length; i += 3) {
    const r = px[i],
      g = px[i + 1],
      b = px[i + 2];
    counts.set(
      (r << 16) | (g << 8) | b,
      (counts.get((r << 16) | (g << 8) | b) ?? 0) + 1,
    );
    if (
      palette.some(
        ([pr, pg, pb]) =>
          Math.abs(r - pr) + Math.abs(g - pg) + Math.abs(b - pb) <=
          COLOR_TOLERANCE,
      )
    )
      inPalette++;
  }
  return { dominant: Math.max(...counts.values()) / n, palette: inPalette / n };
};

type SceneReport = {
  id: string;
  template: string;
  issues: string[];
  shots: {
    file: string;
    tag: string;
    frame: number;
    dominant: number;
    palette: number;
  }[];
  sheet: string;
};
const reports: SceneReport[] = [];
for (const id of ids) {
  const i = sb.scenes.findIndex((s) => s.id === id);
  const scene = sb.scenes[i];
  const tokens = mergeTokens(styles[sb.style], scene.styleOverride);
  const palette = resolveStyle(tokens).palette.map(parseColor);
  const issues: string[] = [];
  const sceneShots = shots
    .filter((s) => s.sceneIndex === i)
    .map((s) => {
      const a = analyse(s.file, palette);
      if (a.dominant > BLANK_MAX)
        issues.push(
          `${s.tag} (f${s.frame}): ${(a.dominant * 100).toFixed(1)}% one color — empty or failed load?`,
        );
      if (tokens.raster2d.quantize && a.palette < PALETTE_MIN)
        issues.push(
          `${s.tag} (f${s.frame}): only ${(a.palette * 100).toFixed(1)}% of pixels in palette`,
        );
      return {
        file: path.relative(ROOT, s.file),
        tag: s.tag,
        frame: s.frame,
        dominant: +a.dominant.toFixed(4),
        palette: +a.palette.toFixed(4),
      };
    });
  const timing = timeline.scenes[i];
  const layouts = scene.labels.map((label, li) => {
    const f = Math.min(
      wordFrame(timing, label.atWord) +
        labelTypeFrames(label.text, label.sub, kit),
      timing.durationInFrames - 1,
    );
    return sceneLabelLayouts(sb, i, styles[sb.style], { theatre, frame: f })[
      li
    ];
  });
  layouts.forEach((l, li) => {
    if (!l) {
      issues.push(`label "${scene.labels[li].text}" is behind the camera`);
      return;
    }
    if (l.overflows)
      issues.push(
        `label "${scene.labels[li].text}" does not fit the safe area`,
      );
    else if (l.clamped)
      issues.push(
        `label "${scene.labels[li].text}" pushed inside the safe area (check anchor/dy)`,
      );
  });
  for (const w of validation.warnings)
    if (w.includes(` ${id}:`) && w.includes("overlap"))
      issues.push(w.split(": ").slice(1).join(": "));
  issues.push(...(determinism.get(id) ?? []));

  // Contact sheet: key frames side by side, safe-area lines in red, caption band in cyan.
  const sheet = path.join(qaDir, `${id}_sheet.png`);
  const files = shots.filter((s) => s.sceneIndex === i).map((s) => s.file);
  const lines = [
    `drawbox=x=0:y=${Math.round(SAFE.bottom * TILE.h)}:w=${TILE.w}:h=3:color=red@0.9:t=fill`,
    `drawbox=x=${Math.round(SAFE.right * TILE.w)}:y=0:w=3:h=${TILE.h}:color=red@0.9:t=fill`,
    `drawbox=x=0:y=${Math.round((SAFE.bottom - CAPTION_BAND) * TILE.h)}:w=${TILE.w}:h=2:color=cyan@0.9:t=fill`,
  ].join(",");
  const graph =
    files
      .map((_, k) => `[${k}]scale=${TILE.w}:${TILE.h},${lines}[v${k}]`)
      .join(";") +
    (files.length > 1
      ? `;${files.map((_, k) => `[v${k}]`).join("")}hstack=inputs=${files.length}[out]`
      : "");
  const res = spawnSync("ffmpeg", [
    "-v",
    "error",
    "-y",
    ...files.flatMap((f) => ["-i", f]),
    "-filter_complex",
    graph,
    "-map",
    files.length > 1 ? "[out]" : "[v0]",
    sheet,
  ]);
  if (res.status !== 0) issues.push(`contact sheet failed: ${res.stderr}`);
  reports.push({
    id,
    template: scene.template,
    issues,
    shots: sceneShots,
    sheet: path.relative(ROOT, sheet),
  });
}

// A single-scene run updates its entry and keeps the other scenes' results.
const reportPath = path.join(qaDir, "report.json");
const previous: SceneReport[] = fs.existsSync(reportPath)
  ? JSON.parse(fs.readFileSync(reportPath, "utf8")).scenes
  : [];
const merged = sb.scenes
  .map(
    (s) =>
      reports.find((r) => r.id === s.id) ?? previous.find((r) => r.id === s.id),
  )
  .filter((r): r is SceneReport => r !== undefined);
fs.writeFileSync(
  reportPath,
  JSON.stringify({ slug, scenes: merged }, null, 2) + "\n",
);
for (const r of reports) {
  console.log(
    `${r.issues.length ? "!" : "✓"} ${r.id} ${r.template.padEnd(13)} ${r.sheet}`,
  );
  for (const issue of r.issues) console.log(`    - ${issue}`);
}
console.log(`\nreport: ${path.relative(ROOT, reportPath)}`);
