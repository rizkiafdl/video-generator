/**
 * npm run render [slug]
 *
 * Phase 0: with no slug, renders the `Placeholder` comp to out/placeholder.mp4.
 * Phase 1+ adds: npm run render <slug> → projects/<slug>/out/final.mp4 + thumb.png.
 */
import { renderMedia, selectComposition } from "@remotion/renderer";
import path from "node:path";
import { bundleProject, chromiumOptions, loadEnv, ROOT } from "./lib/remotion";

loadEnv();

const slug = process.argv[2];
if (slug) {
  console.error(
    `Rendering projects/${slug} needs the storyboard pipeline (Phase 1). Run without a slug for the placeholder.`,
  );
  process.exit(1);
}

const compId = "Placeholder";
const outputLocation = path.join(ROOT, "out/placeholder.mp4");

const serveUrl = await bundleProject();
const composition = await selectComposition({
  serveUrl,
  id: compId,
  chromiumOptions,
});

await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  outputLocation,
  chromiumOptions,
  onProgress: ({ progress }) =>
    process.stdout.write(`\rrendering ${Math.round(progress * 100)}%   `),
});

console.log(`\n✓ ${path.relative(ROOT, outputLocation)}`);
