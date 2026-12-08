/**
 * npm run render <slug>  → projects/<slug>/out/final.mp4 + thumb.png + report.json
 * npm run render <slug> -- --style <name>
 *                        → the same storyboard in another installed style (file
 *                          not changed): final.<style>.mp4, thumb.<style>.png,
 *                          report.<style>.json
 * npm run render         → out/placeholder.mp4 (headless WebGL smoke test)
 *
 * With audio (npm run audio): the mix is rendered to a WAV, mastered to
 * MASTER_LUFS / MASTER_TP and muxed with the video. Then the Phase 2 checks
 * run: label/SFX sync (±2 frames), no clipping, length 30–60s.
 * Refuses to render when the audio or a physics bake no longer matches the storyboard.
 */
import { renderMedia, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
import { audioStatus, isAudioComplete } from "../remotion/src/audio";
import { bakeStatus } from "../remotion/src/three/adapters/physics";
import { wordFrame } from "../remotion/src/timing";
import { masterAndMux, measure, tmpFile } from "./lib/ffmpeg";
import {
  loadAudio,
  loadStoryboardAs,
  loadStyles,
  parseCli,
  projectTimeline,
} from "./lib/project";
import { bundleProject, chromiumOptions, loadEnv, ROOT } from "./lib/remotion";
import { loadBake } from "./lib/scene3d";
import { renderCover, styleSuffix } from "./thumb";
import { validateAll } from "./validate";

const MASTER_LUFS = -14;
// Master below the ceiling: AAC encoding adds a few tenths of a dB of true peak.
const MASTER_TP = -1.5;
const TP_CEILING = -1;
const SYNC_TOLERANCE_FRAMES = 2;
const LENGTH_S: [number, number] = [30, 60];

loadEnv();

const cli = parseCli(process.argv.slice(2));
const [slug] = cli.pos;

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
const sb = loadStoryboardAs(slug, cli.str("style"));
const suffix = styleSuffix(sb);
const audioHint = `npm run audio ${slug}${suffix ? ` -- --style ${sb.style}` : ""}`;
const tokens = loadStyles()[sb.style];
const audio = loadAudio(slug);
const status = audioStatus(sb, audio, tokens);
const silent = !status.generated;
if (silent) console.warn(`! no audio yet (${audioHint}); rendering silent`);
else if (!isAudioComplete(status)) {
  console.error(`✗ audio does not match the storyboard; run ${audioHint}`);
  if (status.staleVo.length)
    console.error(`  VO stale: ${status.staleVo.join(", ")}`);
  for (const m of status.missingSfx)
    console.error(`  sfx missing: ${m.sceneId} "${m.prompt}"`);
  if (status.musicStale) console.error("  music prompt changed");
  process.exit(1);
}

const badBakes = sb.scenes.flatMap((scene) => {
  if (scene.template !== "physicsDrop") return [];
  const s = bakeStatus(loadBake(slug, scene.id), scene.props, sb.fps);
  return s === "fresh" ? [] : [`${scene.id} (${s})`];
});
if (badBakes.length) {
  console.error(`✗ physics bake not fresh: ${badBakes.join(", ")}`);
  console.error(`  run npm run bake ${slug}`);
  process.exit(1);
}

const timeline = projectTimeline(sb, tokens, audio);
const inputProps = { ...sb, overlays: { ...sb.overlays, safeArea: false } };
const outDir = path.join(ROOT, "projects", slug, "out");
const finalPath = path.join(outDir, `final${suffix}.mp4`);
fs.mkdirSync(outDir, { recursive: true });

const serveUrl = await bundleProject(slug);
const composition = await selectComposition({
  serveUrl,
  id: slug,
  inputProps,
  chromiumOptions,
});

const videoPath = silent ? finalPath : tmpFile("mp4");
const mixPath = silent ? null : tmpFile("wav");
await renderMedia({
  composition,
  serveUrl,
  codec: "h264",
  outputLocation: videoPath,
  ...(mixPath ? { separateAudioTo: mixPath } : {}),
  inputProps,
  chromiumOptions,
  onProgress: progress,
});
process.stdout.write("\n");

// Thumbnail: the cover still (storyboard `thumbnail`), same as `npm run thumb`.
await renderCover({
  serveUrl,
  sb,
  output: path.join(outDir, `thumb${suffix}.png`),
});

// --- Mastering + Phase 2 checks ---------------------------------------------
const lengthS = timeline.durationInFrames / sb.fps;
const checks: Record<string, { pass: boolean; detail: string }> = {
  length: {
    pass: lengthS >= LENGTH_S[0] && lengthS <= LENGTH_S[1],
    detail: `${lengthS.toFixed(1)}s (target ${LENGTH_S[0]}–${LENGTH_S[1]}s)`,
  },
};

let mix = null;
if (mixPath) {
  const pre = measure(mixPath);
  masterAndMux({
    video: videoPath,
    mix: mixPath,
    output: finalPath,
    I: MASTER_LUFS,
    TP: MASTER_TP,
  });
  const post = measure(finalPath);
  mix = { preMaster: pre, final: post };
  checks.noClipping = {
    // Pre-master: the sum of stems never hit full scale. Final: true peak at the ceiling.
    pass: pre.samplePeakDb < -0.1 && post.truePeakDb <= TP_CEILING,
    detail: `pre-master sample peak ${pre.samplePeakDb.toFixed(1)} dBFS, final true peak ${post.truePeakDb.toFixed(1)} dBTP (ceiling ${TP_CEILING})`,
  };
  checks.loudness = {
    pass: Math.abs(post.integratedLufs - MASTER_LUFS) <= 1,
    detail: `${post.integratedLufs.toFixed(1)} LUFS integrated (target ${MASTER_LUFS})`,
  };

  // Sync: where each label/SFX shows vs. where its word is in the VO audio.
  const items: { scene: string; what: string; offsetFrames: number }[] = [];
  for (const [i, scene] of sb.scenes.entries()) {
    const t = timeline.scenes[i];
    const clip = audio!.vo.find((c) => c.id === scene.id)!;
    const audioFrame = (w: number) =>
      t.from +
      t.vo!.from +
      (clip.words[Math.min(w, clip.words.length - 1)].startMs / 1000) * sb.fps;
    for (const l of scene.labels)
      items.push({
        scene: scene.id,
        what: `label ${l.text}`,
        offsetFrames: t.from + wordFrame(t, l.atWord) - audioFrame(l.atWord),
      });
    for (const x of scene.sfx)
      items.push({
        scene: scene.id,
        what: `sfx ${x.prompt}`,
        offsetFrames: t.from + wordFrame(t, x.atWord) - audioFrame(x.atWord),
      });
  }
  const worst = Math.max(0, ...items.map((x) => Math.abs(x.offsetFrames)));
  checks.sync = {
    pass: worst <= SYNC_TOLERANCE_FRAMES,
    detail: `${items.length} labels/SFX, worst offset ${worst.toFixed(2)} frames (tolerance ±${SYNC_TOLERANCE_FRAMES})`,
  };
  fs.writeFileSync(
    path.join(outDir, `report${suffix}.json`),
    JSON.stringify({ slug, lengthS, mix, sync: items, checks }, null, 2) + "\n",
  );
}

console.log(
  `✓ projects/${slug}/out/final${suffix}.mp4 + thumb${suffix}.png${mixPath ? ` + report${suffix}.json` : ""}`,
);
for (const [name, c] of Object.entries(checks))
  console.log(`  ${c.pass ? "✓" : "✗"} ${name}: ${c.detail}`);
// A silent render is a preview: its checks are informative only.
if (!silent && Object.values(checks).some((c) => !c.pass)) process.exitCode = 1;
