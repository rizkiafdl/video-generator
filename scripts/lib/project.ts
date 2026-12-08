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
