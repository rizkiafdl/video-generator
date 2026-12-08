import { BakeSchema, type Bake } from "../three/adapters/physics";

// Bundle-only: projects/<slug>/physics/<sceneId>.json, written by `npm run bake`.
const ctx = import.meta.webpackContext("../../../projects", {
  recursive: true,
  regExp: /^\.\/[^/]+\/physics\/[^/]+\.json$/,
});

/** slug → sceneId → bake (null if the file is invalid; validate reports why). */
export const PHYSICS: Record<string, Record<string, Bake | null>> = {};
for (const key of ctx.keys()) {
  const [, slug, , file] = key.split("/");
  const parsed = BakeSchema.safeParse(ctx(key));
  (PHYSICS[slug] ??= {})[file.replace(/\.json$/, "")] = parsed.success
    ? parsed.data
    : null;
}
