import { useCurrentFrame } from "remotion";
import { useStyle } from "../style/context";
import { FONTS } from "../style/fonts";
import { SAFE } from "./layout";
import { boxShadow } from "./textStyle";

/** "> SLOW-MO x0.35" tag, top-left of the safe area. pixel kit: the cursor blinks on a fixed frame cycle. */
export const SlowMoTag: React.FC = () => {
  const frame = useCurrentFrame();
  const { tokens, paint } = useStyle();
  const kit = tokens.ui.kit;
  const on = frame % 20 < 12;

  return (
    <div
      style={{
        position: "absolute",
        left: `${SAFE.left * 100}%`,
        top: `${SAFE.top * 100}%`,
        padding: "14px 18px",
        background: paint("accent"),
        color: paint("bg"),
        border: `4px solid ${tokens.outline.color}`,
        borderRadius: tokens.ui.radius,
        boxShadow: boxShadow(kit, tokens.outline.color, 6),
        fontFamily: FONTS[tokens.label.font].family,
        fontWeight: FONTS[tokens.label.font].weight,
        fontSize: 32,
        lineHeight: 1,
        whiteSpace: "pre",
      }}
    >
      {kit === "pixel"
        ? `${on ? ">" : " "} SLOW-MO x${tokens.camera.slowmoRate}`
        : `SLOW-MO ×${tokens.camera.slowmoRate}`}
    </div>
  );
};
