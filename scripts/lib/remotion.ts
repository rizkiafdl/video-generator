import { bundle } from "@remotion/bundler";
import type { ChromiumOptions } from "@remotion/renderer";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const ROOT = path.resolve(import.meta.dirname, "../..");
export const ENTRY = path.join(ROOT, "remotion/src/index.ts");

// Node APIs ignore remotion.config.ts, so mirror its options here (SPEC §4: headless GL).
export const chromiumOptions: ChromiumOptions = {
  gl: (process.env.REMOTION_GL as ChromiumOptions["gl"]) ?? "angle",
};

export const loadEnv = () => {
  try {
    process.loadEnvFile(path.join(ROOT, ".env"));
  } catch {
    // .env is optional until Phase 2 (ElevenLabs).
  }
};

// Never copied into a render bundle: previous renders and QA stills.
const SKIP_IN_BUNDLE = new Set(["out", "qa"]);

/**
 * Studio serves projects/ as the public dir (remotion.config.ts). A render
 * bundle copies its public dir, so give it only projects/<slug> (same
 * staticFile paths, without other projects' renders).
 */
const publicDirFor = (slug: string | undefined) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bitreel-public-"));
  if (slug) {
    fs.cpSync(path.join(ROOT, "projects", slug), path.join(dir, slug), {
      recursive: true,
      filter: (src) => !SKIP_IN_BUNDLE.has(path.basename(src)),
    });
  }
  return dir;
};

export const bundleProject = (slug?: string) =>
  bundle({
    entryPoint: ENTRY,
    rspack: true,
    publicDir: publicDirFor(slug),
    onProgress: (p) => process.stdout.write(`\rbundling ${p}%   `),
  }).then((url) => {
    process.stdout.write("\n");
    return url;
  });
