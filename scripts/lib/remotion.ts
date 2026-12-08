import { bundle } from "@remotion/bundler";
import type { ChromiumOptions } from "@remotion/renderer";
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

export const bundleProject = () =>
  bundle({
    entryPoint: ENTRY,
    rspack: true,
    onProgress: (p) => process.stdout.write(`\rbundling ${p}%   `),
  }).then((url) => {
    process.stdout.write("\n");
    return url;
  });
