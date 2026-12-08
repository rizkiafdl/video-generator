import manifestJson from "../../../assets/manifest.json";
import type { AnyAssetDef } from "../assets/defineAsset";
import { ManifestSchema, resolveManifestEntry } from "../schema/manifest";

// Bundle-only: compiles every styles/<style>/assets/*.tsx module in.
const ctx = import.meta.webpackContext("../../../styles", {
  recursive: true,
  regExp: /^\.\/[^/]+\/assets\/[^/]+\.tsx$/,
});

const modules: Record<string, AnyAssetDef> = Object.fromEntries(
  ctx
    .keys()
    .map((key) => [
      `styles/${key.slice(2)}`,
      (ctx(key) as { default: AnyAssetDef }).default,
    ]),
);

export const MANIFEST = ManifestSchema.parse(manifestJson);

/** Asset by name for a style: styles/<style>/assets → styles/_shared/assets (SPEC §6.2). */
export const resolveAsset = (
  name: string,
  style: string,
): AnyAssetDef | null => {
  const entry = resolveManifestEntry(MANIFEST, name, style);
  return entry ? (modules[entry.path] ?? null) : null;
};
