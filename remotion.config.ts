/**
 * Applies to the Remotion CLI only (`npm run studio`, `npx remotion ...`).
 * `scripts/render.ts` uses the Node APIs, which ignore this file, so it passes
 * the same options explicitly. Keep both in sync.
 *
 * All options: https://remotion.dev/docs/config
 */
import { Config } from "@remotion/cli/config";

Config.setEntryPoint("remotion/src/index.ts");
// projects/ is the public dir: staticFile("<slug>/audio/vo.mp3") works, and
// StudioSync can write Studio edits back to projects/<slug>/storyboard.json.
Config.setPublicDir("projects");
Config.setRspack(true);
// three.js needs a GPU-backed GL in headless Chrome. Override with REMOTION_GL
// (e.g. "swangle" on a Linux CI box without a GPU).
Config.setChromiumOpenGlRenderer(
  (process.env.REMOTION_GL as "angle" | undefined) ?? "angle",
);
Config.setVideoImageFormat("jpeg");
