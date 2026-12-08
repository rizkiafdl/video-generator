import { createContext, useContext } from "react";
import type { ResolvedStyle } from "./resolve";

export const StyleContext = createContext<ResolvedStyle | null>(null);

/** Active style (tokens + palette helpers). Must be under <StyleProvider>. */
export const useStyle = (): ResolvedStyle => {
  const style = useContext(StyleContext);
  if (!style) throw new Error("useStyle() must be used inside <StyleProvider>");
  return style;
};
