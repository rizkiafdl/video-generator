import { useCurrentFrame } from "remotion";
import type { PaletteKey } from "../schema/tokens";
import { useStyle } from "../style/context";
import { FONTS } from "../style/fonts";
import { SAFE } from "./layout";
import { popIn, textOutline } from "./textStyle";

/** Big headline in the style's title font and UI kit, centred in the safe area at `y` (frame fraction). Pops in at `appearAt`. */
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
  const kit = tokens.ui.kit;
  const { scale, opacity } = popIn(kit, local, { from: 1.4, overshoot: 0.92 });
  // pixel: hard outline + solid drop in a darker accent. clean: soft stroke + shadow only.
  const textShadow =
    kit === "pixel"
      ? `${textOutline(kit, tokens.outline.color, 8)}, 0 ${size / 5}px 0 ${paint(shadow, -1)}`
      : textOutline(kit, tokens.outline.color, 10);

  return (
    <div
      style={{
        position: "absolute",
        left: `${SAFE.left * 100}%`,
        width: `${(SAFE.right - SAFE.left) * 100}%`,
        top: `${y * 100}%`,
        translate: "0 -50%",
        scale,
        opacity,
        textAlign: "center",
        fontFamily: FONTS[tokens.title.font].family,
        fontWeight: FONTS[tokens.title.font].weight,
        letterSpacing: kit === "clean" ? "-0.01em" : undefined,
        fontSize: size,
        lineHeight: 1.25,
        color: paint(color),
        textShadow,
        whiteSpace: "pre-wrap",
      }}
    >
      {text.toUpperCase()}
    </div>
  );
};
