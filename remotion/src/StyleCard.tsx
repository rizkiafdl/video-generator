import { AbsoluteFill } from "remotion";
import { z } from "zod";
import { STYLE_NAMES } from "./registry/styles";
import { LabelSchema } from "./schema/storyboard";
import { PALETTE_KEYS } from "./schema/tokens";
import { useStyle } from "./style/context";
import { FONTS } from "./style/fonts";
import { StyleProvider } from "./style/StyleProvider";
import { Label } from "./ui/Label";
import { SlowMoTag } from "./ui/SlowMoTag";
import { applyCase, boxShadow, textOutline } from "./ui/textStyle";

export const styleCardSchema = z.object({ style: z.enum(STYLE_NAMES) });

const FLAT = { zoom: 1, focus: [0.5, 0.5] as [number, number] };
const SAMPLE_LABEL = LabelSchema.parse({
  text: "LABEL",
  sub: "TWO LINES",
  anchor: [0.2, 0.74],
  atWord: 0,
  side: "right",
  dy: -0.04,
});

const Card: React.FC = () => {
  const { tokens, ramps, paint } = useStyle();
  const kit = tokens.ui.kit;
  const ink = tokens.outline.color;
  const font = (name: keyof typeof FONTS) => ({
    fontFamily: FONTS[name].family,
    fontWeight: FONTS[name].weight,
  });

  return (
    <AbsoluteFill
      style={{ background: paint("bg"), padding: "260px 64px 140px" }}
    >
      <div
        style={{
          ...font(tokens.title.font),
          fontSize: Math.round(tokens.title.size * 0.8),
          color: paint("label"),
          textShadow: textOutline(kit, ink, 6),
          lineHeight: 1.1,
        }}
      >
        {tokens.name.toUpperCase()}
      </div>
      <div
        style={{
          ...font(tokens.label.font),
          fontSize: 24,
          color: paint("accent"),
          marginTop: 24,
          lineHeight: 1.5,
        }}
      >
        {`ui ${kit} · pixelScale ${tokens.pixelScale} · 3D pixelate ${tokens.postfx3d.pixelate}`}
        <br />
        {`${tokens.shading.steps} steps${tokens.shading.dither ? " · dither" : ""}${tokens.postfx3d.toon ? " · toon" : " · smooth"} · outline ${tokens.outline.width}px`}
      </div>

      {/* palette: every key with its shading ramp */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: "18px 32px",
          marginTop: 56,
        }}
      >
        {PALETTE_KEYS.map((key) => (
          <div
            key={key}
            style={{ display: "flex", alignItems: "center", gap: 14 }}
          >
            <div style={{ display: "flex" }}>
              {ramps[key].map((c, i) => (
                <div
                  key={i}
                  style={{
                    width: 44,
                    height: 56,
                    background: c,
                    border: `3px solid ${ink}`,
                    marginLeft: i ? -3 : 0,
                    borderRadius:
                      kit === "clean" &&
                      (i === 0 || i === ramps[key].length - 1)
                        ? i === 0
                          ? "10px 0 0 10px"
                          : "0 10px 10px 0"
                        : 0,
                  }}
                />
              ))}
            </div>
            <div
              style={{
                ...font(tokens.label.font),
                fontSize: 22,
                color: paint("label"),
              }}
            >
              {key}
            </div>
          </div>
        ))}
      </div>

      {/* caption sample */}
      <div
        style={{
          position: "absolute",
          left: 64,
          right: 64,
          top: 1500,
          textAlign: "center",
          ...font(tokens.caption.font),
          fontSize: tokens.caption.size,
          lineHeight: 1.3,
          color: paint("label"),
          textShadow: textOutline(kit, ink, 6),
        }}
      >
        {applyCase("Captions look ", tokens.caption.case)}
        <span style={{ color: paint(tokens.caption.highlight) }}>
          {applyCase("like this", tokens.caption.case)}
        </span>
      </div>

      {/* UI chip in the kit's shape */}
      <div
        style={{
          position: "absolute",
          right: 160,
          top: 1290,
          padding: "12px 18px",
          background: paint("accent"),
          color: paint("bg"),
          border: `4px solid ${ink}`,
          borderRadius: tokens.ui.radius,
          boxShadow: boxShadow(kit, ink, 6),
          ...font(tokens.label.font),
          fontSize: 26,
        }}
      >
        ACCENT
      </div>

      <Label label={SAMPLE_LABEL} cam={FLAT} appearAt={-100} />
      <SlowMoTag />
    </AbsoluteFill>
  );
};

/**
 * Style card for the style test board (`npm run styleboard <style>`):
 * palette ramps, fonts and the UI kit (label, caption, chip, slow-mo tag).
 */
export const StyleCard: React.FC<z.infer<typeof styleCardSchema>> = ({
  style,
}) => (
  <StyleProvider name={style}>
    <Card />
  </StyleProvider>
);
