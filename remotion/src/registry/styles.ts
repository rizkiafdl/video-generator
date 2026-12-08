import { TokensSchema, type Tokens } from "../schema/tokens";

// Bundle-only: discovers styles/<name>/tokens.json at compile time.
const ctx = import.meta.webpackContext("../../../styles", {
  recursive: true,
  regExp: /^\.\/[^/_][^/]*\/tokens\.json$/,
});

export const STYLES: Record<string, Tokens> = Object.fromEntries(
  ctx.keys().map((key) => {
    const tokens = TokensSchema.parse(ctx(key));
    return [tokens.name, tokens];
  }),
);

export const STYLE_NAMES = Object.keys(STYLES).sort() as [string, ...string[]];
if (STYLE_NAMES.length === 0)
  throw new Error("No style packs found in styles/");
