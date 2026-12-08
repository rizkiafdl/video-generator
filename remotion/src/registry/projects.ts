import { makeStoryboardSchema } from "../schema/storyboard";
import { STYLE_NAMES } from "./styles";

// Bundle-only: every projects/<slug>/storyboard.json becomes a composition.
// Editing the file (by hand, by Claude, or via StudioSync) hot-reloads Studio.
const ctx = import.meta.webpackContext("../../../projects", {
  recursive: true,
  regExp: /^\.\/[^/]+\/storyboard\.json$/,
});

export const storyboardSchema = makeStoryboardSchema(STYLE_NAMES);

export type ProjectEntry = {
  dir: string;
  /** File contents as written on disk (for StudioSync comparisons). */
  raw: unknown;
  result: ReturnType<typeof storyboardSchema.safeParse>;
};

export const PROJECTS: ProjectEntry[] = ctx
  .keys()
  .sort()
  .map((key) => {
    const raw = ctx(key);
    return {
      dir: key.split("/")[1],
      raw,
      result: storyboardSchema.safeParse(raw),
    };
  });
