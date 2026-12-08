import { useCurrentFrame } from "remotion";
import type { PaletteKey } from "../schema/tokens";
import { useStyle } from "../style/context";
import { FONTS } from "../style/fonts";
import { SAFE } from "./layout";
import { pixelOutline } from "./textStyle";

/** Big pixel headline, centred in the safe area at `y` (frame fraction). Pops in at `appearAt`. */
export const TitleCard: React.FC<{
  text: string;
  y: number;
  appearAt?: number;
  color?: PaletteKey;
  shadow?: PaletteKey;
  sizeScale?: number;
}> = ({
  text,
  y,
  appearAt = 0,
  color = "label",
  shadow = "accent",
  sizeScale = 1,
}) => {
  const frame = useCurrentFrame();
  const { tokens, paint } = useStyle();
  const local = frame - appearAt;
  if (local < 0 || !text) return null;
  const size = Math.round((tokens.title.size * sizeScale) / 8) * 8;
  const scale = local < 2 ? 1.4 : local < 4 ? 0.92 : 1;

  return (
    <div
      style={{
        position: "absolute",
        left: `${SAFE.left * 100}%`,
        width: `${(SAFE.right - SAFE.left) * 100}%`,
        top: `${y * 100}%`,
        translate: "0 -50%",
        scale,
        textAlign: "center",
        fontFamily: FONTS[tokens.title.font].family,
        fontSize: size,
        lineHeight: 1.25,
        color: paint(color),
        textShadow: `${pixelOutline(tokens.outline.color, 8)}, 0 ${size / 5}px 0 ${paint(shadow, -1)}`,
        whiteSpace: "pre-wrap",
      }}
    >
      {text.toUpperCase()}
    </div>
  );
};
