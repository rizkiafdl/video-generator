/**
 * npm run styleboard <style>   (used by the /new-style skill, SPEC §12)
 *
 * Renders the style test board for review:
 *   1. the style card (`style-card`: palette ramps, fonts, UI kit),
 *   2. a 2D sample scene (projects/style-board b1: crossSection + Leech),
 *   3. a 3D sample scene (projects/style-board b2: exploded3d + Motor),
 * all in <style> (the style-board storyboard file is not changed). Writes the
 * three full-size stills to styles/<style>/refs/board/ and a side-by-side
 * board at half size to styles/<style>/refs/board.png (the review image, and
 * a reference for later visual QA).
 */
import {
  openBrowser,
  renderStill,
  selectComposition,
} from "@remotion/renderer";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { wordFrame } from "../remotion/src/timing";
import { labelTypeFrames } from "../remotion/src/ui/layout";
import {
  loadStoryboardAs,
  loadStyles,
  projectTimeline,
  STYLES_DIR,
} from "./lib/project";
import { bundleProject, chromiumOptions, ROOT } from "./lib/remotion";

const BOARD = "style-board";

const [style] = process.argv.slice(2);
const styles = loadStyles();
if (!style || !styles[style]) {
  console.error(
    `usage: npm run styleboard <style>   (installed: ${Object.keys(styles).join(", ")})`,
  );
  process.exit(2);
}

const sb = loadStoryboardAs(BOARD, style);
const tokens = styles[style];
const timeline = projectTimeline(sb, tokens, null);
// 2D: when its label is fully shown. 3D: late in the scene (exploded, labels shown).
const [s2d, s3d] = timeline.scenes;
const label = sb.scenes[0].labels[0];
const frame2d =
  s2d.from +
  Math.min(
    s2d.durationInFrames - 1,
    wordFrame(s2d, label.atWord) +
      labelTypeFrames(label.text, label.sub, tokens.ui.kit) +
      2,
  );
const frame3d = s3d.from + s3d.durationInFrames - 4;

const outDir = path.join(STYLES_DIR, style, "refs", "board");
fs.mkdirSync(outDir, { recursive: true });
const files = {
  card: path.join(outDir, "1-card.png"),
  twoD: path.join(outDir, "2-scene-2d.png"),
  threeD: path.join(outDir, "3-scene-3d.png"),
};

const serveUrl = await bundleProject(BOARD);
const browser = await openBrowser("chrome", { chromiumOptions });
const still = async (
  id: string,
  inputProps: Record<string, unknown>,
  frame: number,
  output: string,
) => {
  const composition = await selectComposition({
    serveUrl,
    id,
    inputProps,
    puppeteerInstance: browser,
  });
  await renderStill({
    composition,
    serveUrl,
    frame,
    output,
    imageFormat: "png",
    inputProps,
    puppeteerInstance: browser,
  });
  console.log(`  ${path.relative(ROOT, output)}`);
};

await still("style-card", { style }, 0, files.card);
await still(BOARD, sb, frame2d, files.twoD);
await still(BOARD, sb, frame3d, files.threeD);
await browser.close({ silent: true });

const board = path.join(STYLES_DIR, style, "refs", "board.png");
const ff = spawnSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    "-i",
    files.card,
    "-i",
    files.twoD,
    "-i",
    files.threeD,
    "-filter_complex",
    "[0][1][2]hstack=3,scale=iw/2:-1:flags=area",
    board,
  ],
  { encoding: "utf8" },
);
if (ff.status !== 0) {
  console.error(`✗ ffmpeg: ${ff.stderr}`);
  process.exit(1);
}
console.log(`✓ ${path.relative(ROOT, board)}`);
