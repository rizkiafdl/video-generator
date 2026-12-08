/**
 * Node-side loaders for styles, the asset manifest and storyboards.
 * Mirrors remotion/src/registry/* (which only works inside the bundle).
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { AnyAssetDef } from "../../remotion/src/assets/defineAsset";
import {
  ManifestSchema,
  type ManifestEntry,
} from "../../remotion/src/schema/manifest";
import {
  makeStoryboardSchema,
  type Storyboard,
} from "../../remotion/src/schema/storyboard";
import { TokensSchema, type Tokens } from "../../remotion/src/schema/tokens";
import { freshVo } from "../../remotion/src/audio";
import {
  AudioManifestSchema,
  type AudioManifest,
} from "../../remotion/src/schema/audio";
import { buildTimeline } from "../../remotion/src/timing";
import { ROOT } from "./remotion";

export const STYLES_DIR = path.join(ROOT, "styles");
export const PROJECTS_DIR = path.join(ROOT, "projects");
export const MANIFEST_PATH = path.join(ROOT, "assets/manifest.json");

const readJson = (file: string): unknown =>
  JSON.parse(fs.readFileSync(file, "utf8"));

export const styleDirs = () =>
  fs
    .readdirSync(STYLES_DIR, { withFileTypes: true })
    .filter(
      (d) =>
        d.isDirectory() &&
        !d.name.startsWith("_") &&
        fs.existsSync(path.join(STYLES_DIR, d.name, "tokens.json")),
    )
    .map((d) => d.name)
    .sort();

export const loadStyles = (): Record<string, Tokens> =>
  Object.fromEntries(
    styleDirs().map((dir) => [
      dir,
      TokensSchema.parse(readJson(path.join(STYLES_DIR, dir, "tokens.json"))),
    ]),
  );

export const storyboardSchema = () => {
  const names = styleDirs();
  if (names.length === 0) throw new Error("No style packs found in styles/");
  return makeStoryboardSchema(names as [string, ...string[]]);
};

export const projectSlugs = () =>
  fs
    .readdirSync(PROJECTS_DIR, { withFileTypes: true })
    .filter(
      (d) =>
        d.isDirectory() &&
        fs.existsSync(path.join(PROJECTS_DIR, d.name, "storyboard.json")),
    )
    .map((d) => d.name)
    .sort();

export const storyboardPath = (slug: string) =>
  path.join(PROJECTS_DIR, slug, "storyboard.json");

export const loadStoryboard = (slug: string): Storyboard => {
  const file = storyboardPath(slug);
  if (!fs.existsSync(file))
    throw new Error(`No storyboard at ${path.relative(ROOT, file)}`);
  return storyboardSchema().parse(readJson(file));
};

/**
 * Positionals + flags. `--name value` for the flags in `valued`, `--name` alone
 * for the others. (npm needs `--` before flags: `npm run qa x -- --style y`.)
 */
export const parseCli = (argv: string[], valued: string[] = ["style"]) => {
  const pos: string[] = [];
  const flags = new Map<string, string | true>();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) pos.push(a);
    else if (valued.includes(a.slice(2)) && argv[i + 1] !== undefined)
      flags.set(a.slice(2), argv[++i]);
    else flags.set(a.slice(2), true);
  }
  const str = (name: string) => {
    const v = flags.get(name);
    return typeof v === "string" ? v : undefined;
  };
  return { pos, has: (name: string) => flags.has(name), str };
};

/**
 * The storyboard, optionally previewed in another installed style
 * (`--style <name>`): same file, only `style` swapped (SPEC §13 Phase 5).
 */
export const loadStoryboardAs = (slug: string, style?: string): Storyboard => {
  const sb = loadStoryboard(slug);
  if (!style || style === sb.style) return sb;
  if (!styleDirs().includes(style))
    throw new Error(
      `Unknown style "${style}". Installed: ${styleDirs().join(", ")}`,
    );
  return { ...sb, style };
};

export const readStoryboardRaw = (slug: string) =>
  readJson(storyboardPath(slug));

export const loadManifest = (): ManifestEntry[] =>
  ManifestSchema.parse(readJson(MANIFEST_PATH));

export const importAsset = async (
  entry: ManifestEntry,
): Promise<AnyAssetDef> => {
  const mod = (await import(
    pathToFileURL(path.join(ROOT, entry.path)).href
  )) as { default: AnyAssetDef };
  return mod.default;
};

export const projectDir = (slug: string) => path.join(PROJECTS_DIR, slug);
export const audioDir = (slug: string) =>
  path.join(PROJECTS_DIR, slug, "audio");
export const audioManifestPath = (slug: string) =>
  path.join(audioDir(slug), "audio.json");

/** projects/<slug>/audio/audio.json, or null before `npm run audio` ran. */
export const loadAudio = (slug: string): AudioManifest | null => {
  const file = audioManifestPath(slug);
  return fs.existsSync(file) ? AudioManifestSchema.parse(readJson(file)) : null;
};

/** The timeline the bundle will build: fresh VO clips replace the estimate. */
export const projectTimeline = (
  sb: Storyboard,
  tokens: Tokens = loadStyles()[sb.style],
  audio: AudioManifest | null = loadAudio(sb.slug),
) => buildTimeline(sb, freshVo(sb, audio, tokens));
