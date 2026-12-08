/**
 * npm run thumb <slug> [-- --style <name>]
 *   → projects/<slug>/out/thumb.png (thumb.<style>.png with --style)
 *
 * Renders the cover still (`<slug>-thumb`, Studio "thumbnails" folder): the
 * video frozen at storyboard `thumbnail.scene` / `thumbnail.at`, no captions,
 * plus the optional `thumbnail.title`. `npm run render` calls the same code.
 */
import { renderStill, selectComposition } from "@remotion/renderer";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Storyboard } from "../remotion/src/schema/storyboard";
import { loadStoryboard, loadStoryboardAs, parseCli } from "./lib/project";
import { bundleProject, chromiumOptions, ROOT } from "./lib/remotion";

/** `.clean-3d` when previewing another style than the file's, else "". */
export const styleSuffix = (sb: Storyboard) =>
  sb.style === loadStoryboard(sb.slug).style ? "" : `.${sb.style}`;

export const renderCover = async (opts: {
  serveUrl: string;
  sb: Storyboard;
  output: string;
}) => {
  const inputProps = {
    ...opts.sb,
    overlays: { ...opts.sb.overlays, safeArea: false },
  };
  const composition = await selectComposition({
    serveUrl: opts.serveUrl,
    id: `${opts.sb.slug}-thumb`,
    inputProps,
    chromiumOptions,
  });
  fs.mkdirSync(path.dirname(opts.output), { recursive: true });
  await renderStill({
    composition,
    serveUrl: opts.serveUrl,
    output: opts.output,
    imageFormat: "png",
    inputProps,
    chromiumOptions,
  });
};

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const cli = parseCli(process.argv.slice(2));
  const [slug] = cli.pos;
  if (!slug) {
    console.error("usage: npm run thumb <slug> [-- --style <name>]");
    process.exit(2);
  }
  const sb = loadStoryboardAs(slug, cli.str("style"));
  const output = path.join(
    ROOT,
    "projects",
    slug,
    "out",
    `thumb${styleSuffix(sb)}.png`,
  );
  await renderCover({ serveUrl: await bundleProject(slug), sb, output });
  console.log(`✓ ${path.relative(ROOT, output)}`);
}
