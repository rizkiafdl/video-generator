import { z } from "zod";

/** assets/manifest.json (SPEC §6.2). Search it before creating an asset. */
export const ManifestEntrySchema = z.object({
  name: z.string().regex(/^[A-Z][A-Za-z0-9]*$/, "asset names are PascalCase"),
  /** Repo-relative path to the module, e.g. styles/_shared/assets/Leech.tsx */
  path: z.string().regex(/^styles\/[^/]+\/assets\/[^/]+\.tsx$/),
  style: z.string().describe('"shared" or a style name'),
  kind: z.enum(["2d", "3d"]),
  tags: z.array(z.string()),
  /** Human-readable prop docs: prop name → "type, range, default". */
  props: z.record(z.string(), z.string()),
});
export const ManifestSchema = z.array(ManifestEntrySchema);
export type ManifestEntry = z.infer<typeof ManifestEntrySchema>;

/** Resolution order (SPEC §6.2): active style → shared. */
export const resolveManifestEntry = (
  manifest: readonly ManifestEntry[],
  name: string,
  style: string,
) =>
  manifest.find((e) => e.name === name && e.style === style) ??
  manifest.find((e) => e.name === name && e.style === "shared") ??
  null;
