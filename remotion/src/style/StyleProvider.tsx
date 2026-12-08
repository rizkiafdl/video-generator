import { useMemo } from "react";
import { STYLES } from "../registry/styles";
import type { TokensOverride } from "../schema/tokens";
import { StyleContext } from "./context";
import { ensureFont } from "./fonts";
import { mergeTokens, resolveStyle } from "./resolve";

/** Provides a style pack, optionally with a per-scene `styleOverride` (SPEC §6.3). */
export const StyleProvider: React.FC<{
  name: string;
  override?: TokensOverride | null;
  children: React.ReactNode;
}> = ({ name, override, children }) => {
  const base = STYLES[name];
  if (!base)
    throw new Error(
      `Unknown style "${name}". Installed: ${Object.keys(STYLES).join(", ")}`,
    );

  const style = useMemo(
    () => resolveStyle(mergeTokens(base, override)),
    [base, override],
  );
  ensureFont(style.tokens.label.font);
  ensureFont(style.tokens.caption.font);
  ensureFont(style.tokens.title.font);

  return (
    <StyleContext.Provider value={style}>{children}</StyleContext.Provider>
  );
};
