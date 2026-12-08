/**
 * npm run render <slug>  → projects/<slug>/out/final.mp4 + thumb.png
 * npm run render         → out/placeholder.mp4 (headless WebGL smoke test)
 */
import {
  renderMedia,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
import { buildTimeline } from "../remotion/src/timing";
import { loadStoryboard } from "./lib/project";
import { bundleProject, chromiumOptions, loadEnv, ROOT } from "./lib/remotion";
import { validateAll } from "./validate";

loadEnv();

const slug = process.argv[2];

const progress = ({ progress }: { progress: number }) =>
  process.stdout.write(`\rrendering ${Math.round(progress * 100)}%   `);

if (!slug) {
  const serveUrl = await bundleProject();
  const composition = await selectComposition({
    serveUrl,
    id: "Placeholder",
    chromiumOptions,
  });
  const outputLocation = path.join(ROOT, "out/placeholder.mp4");
  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation,
    chromiumOptions,
    onProgress: progress,
  });
  console.log(`\n✓ ${path.relative(ROOT, outputLocation)}`);
  process.exit(0);
}

const report = await validateAll([slug]);
for (const w of report.warnings) console.warn(`! ${w}`);
if (report.errors.length) {
  for (const e of report.errors) console.error(`✗ ${e}`);
  process.exit(1);
}

// The file on disk is the source of truth. Preview-only overlays are forced off.
const sb = loadStoryboard(slug);
const inputProps = { ...sb, overlays: { ...sb.overlays, safeArea: false } };
const outDir = path.join(ROOT, "projects", slug, "out");
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await bundleProject(slug);
const composition = await selectComposition({
  serveUrl,
  id: slug,
  inputProps,
  chromiumOptions,
});

await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  outputLocation: path.join(outDir, "final.mp4"),
  inputProps,
  chromiumOptions,
  onProgress: progress,
});

// Thumbnail: 60% into the hook scene (headline and subject both on screen).
const hook = buildTimeline(sb).scenes[0];
await renderStill({
  composition,
  serveUrl,
  frame: hook.from + Math.floor(hook.durationInFrames * 0.6),
  output: path.join(outDir, "thumb.png"),
  imageFormat: "png",
  inputProps,
  chromiumOptions,
});

console.log(`\n✓ projects/${slug}/out/final.mp4 + thumb.png`);
