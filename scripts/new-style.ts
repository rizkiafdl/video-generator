/**
 * npm run new-style <name> [-- --from <style>] [-- --refs <dir>]
 *
 * Scaffolds styles/<name>/ (SPEC §6.1, used by the /new-style skill):
 *   tokens.json  copy of --from (default: the first installed style), renamed
 *   STYLE.md     skeleton with the sections every style must fill in
 *   refs/        images copied from --refs (reference direction only)
 *   assets/      style-only assets (shared ones live in styles/_shared/assets)
 * Then edit tokens.json + STYLE.md and run `npm run styleboard <name>`.
 */
import fs from "node:fs";
import path from "node:path";
import { TokensSchema } from "../remotion/src/schema/tokens";
import { parseCli, styleDirs, STYLES_DIR } from "./lib/project";
import { ROOT } from "./lib/remotion";

const IMAGE = /\.(png|jpe?g|webp|gif)$/i;

const cli = parseCli(process.argv.slice(2), ["from", "refs"]);
const [name] = cli.pos;
if (!name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) {
  console.error(
    "usage: npm run new-style <kebab-name> [-- --from <style>] [-- --refs <dir>]",
  );
  process.exit(2);
}
const dir = path.join(STYLES_DIR, name);
if (fs.existsSync(dir)) {
  console.error(`✗ styles/${name} already exists`);
  process.exit(1);
}
const from = cli.str("from") ?? styleDirs()[0];
if (!styleDirs().includes(from)) {
  console.error(
    `✗ unknown --from style "${from}" (installed: ${styleDirs().join(", ")})`,
  );
  process.exit(1);
}

const base = TokensSchema.parse(
  JSON.parse(
    fs.readFileSync(path.join(STYLES_DIR, from, "tokens.json"), "utf8"),
  ),
);
fs.mkdirSync(path.join(dir, "refs"), { recursive: true });
fs.mkdirSync(path.join(dir, "assets"), { recursive: true });
fs.writeFileSync(path.join(dir, "assets", ".gitkeep"), "");
fs.writeFileSync(
  path.join(dir, "tokens.json"),
  JSON.stringify({ ...base, name }, null, 2) + "\n",
);

const refs = cli.str("refs");
let copied = 0;
if (refs) {
  const src = path.resolve(refs);
  for (const f of fs.readdirSync(src))
    if (IMAGE.test(f)) {
      fs.copyFileSync(path.join(src, f), path.join(dir, "refs", f));
      copied++;
    }
}

fs.writeFileSync(
  path.join(dir, "STYLE.md"),
  `# ${name} — art direction

Read this before you create or change any scene or asset in this style.
Hard numbers live in \`tokens.json\`; this file is the intent behind them.
Started from \`${from}\`. Reference direction: <describe the look in one line>.
Use references as direction only. Never copy anyone's art, characters or branding.

## Look

- <rendering: pixel (pixelScale > 1, raster2d.quantize, postfx3d.pixelate > 1, toon)
  or smooth (pixelScale 1, quantize off, pixelate 1, toon off)>
- <palette intent: what bg, accent and each key are for; all 11 keys must stay>
- <outline, shading steps, light direction>

## Composition

- Vertical 9:16, one subject per scene, inside the safe area (bottom 20%, right 12%).
- <framing habits of this style>

## Motion language

- <UI kit: pixel (stepped pops, typewriter) or clean (eased fades)>
- <camera habits, slow-mo use>

## Labels

- <font, case, leader line, tone>

## Captions

- <font, size, case, highlight color>

## Do / don't

- ✅ <…>
- ❌ <…>
`,
);

console.log(
  `✓ styles/${name}/ (from ${from}${copied ? `, ${copied} refs` : ""})`,
);
console.log(
  `  next: edit tokens.json + STYLE.md, then npm run styleboard ${name}`,
);
console.log(`  ${path.relative(ROOT, dir)}`);
