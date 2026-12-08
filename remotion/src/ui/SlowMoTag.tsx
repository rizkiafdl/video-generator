import { useCurrentFrame } from "remotion";
import { useStyle } from "../style/context";
import { FONTS } from "../style/fonts";
import { SAFE } from "./layout";

/** "> SLOW-MO x0.35" tag, top-left of the safe area. Blinks on a fixed frame cycle. */
export const SlowMoTag: React.FC = () => {
  const frame = useCurrentFrame();
  const { tokens, paint } = useStyle();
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
        boxShadow: `6px 6px 0 ${tokens.outline.color}`,
        fontFamily: FONTS[tokens.label.font].family,
        fontSize: 32,
        lineHeight: 1,
        whiteSpace: "pre",
      }}
    >
      {on ? ">" : " "} SLOW-MO x{tokens.camera.slowmoRate}
    </div>
  );
};
