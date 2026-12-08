import { Easing, interpolate, random, useVideoConfig } from "remotion";
import { project } from "../../camera";
import { PixelCanvas } from "../../pixel/PixelCanvas";
import type { PaletteKey } from "../../schema/tokens";
import { useStyle } from "../../style/context";
import { FONTS } from "../../style/fonts";
import type { ResolvedStyle } from "../../style/resolve";
import { CAPTION_BAND, SAFE } from "../../ui/layout";
import { textOutline } from "../../ui/textStyle";
import {
  Assets,
  SceneShell,
  useSceneClock,
  type TemplateProps,
} from "../SceneShell";

const STAGGER = 3;
const SLIDE = 10;
/** Smallest visible part of a layer (frame fraction) that still gets a name tag. */
const MIN_TAG_SPAN = 0.03;

/** Tissue texture by palette key: fat blobs, muscle fibres, bone pores. */
const texture = (
  ctx: CanvasRenderingContext2D,
  paint: ResolvedStyle["paint"],
  key: PaletteKey,
  band: { x: number; y: number; w: number; h: number; unit: number },
) => {
  const { x, y, w, h, unit } = band;
  if (key === "fat") {
    ctx.fillStyle = paint(key, 1);
    for (let i = 0; i < (w * h) / (260 * unit * unit); i++) {
      const cx = x + random(`fat-x-${i}`) * w;
      const cy = y + 3 * unit + random(`fat-y-${i}`) * (h - 6 * unit);
      ctx.beginPath();
      ctx.ellipse(cx, cy, 3.5 * unit, 2.5 * unit, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (key === "muscle") {
    ctx.fillStyle = paint(key, -1);
    for (let fy = y + 5 * unit; fy < y + h - 2 * unit; fy += 5 * unit) {
      ctx.fillRect(x, Math.round(fy), w, Math.max(1, Math.round(unit)));
    }
  } else if (key === "bone") {
    ctx.fillStyle = paint(key, -1);
    for (let i = 0; i < (w * h) / (500 * unit * unit); i++) {
      ctx.fillRect(
        Math.round(x + random(`bone-x-${i}`) * w),
        Math.round(y + 4 * unit + random(`bone-y-${i}`) * (h - 8 * unit)),
        Math.round(2 * unit),
        Math.round(2 * unit),
      );
    }
  }
};

/** Layered material bands (skin/fat/muscle/bone…), optional surface band above, assets on top. */
export const CrossSection: React.FC<TemplateProps<"crossSection">> = ({
  scene,
  timing,
}) => {
  const { frame, t, cam } = useSceneClock(scene, timing);
  const { width, height } = useVideoConfig();
  const { paint, tokens } = useStyle();
  const p = scene.props;

  const slide = (i: number) =>
    p.reveal
      ? interpolate(frame, [i * STAGGER, i * STAGGER + SLIDE], [-1, 0], {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      : 0;

  // Band tops in frame fractions, for both drawing and the layer tags.
  const tops = p.layers.reduce<number[]>(
    (acc, l, i) => [
      ...acc,
      i === 0 ? p.top : acc[i - 1] + p.layers[i - 1].thickness,
    ],
    [],
  );

  return (
    <SceneShell
      scene={scene}
      timing={timing}
      cam={cam}
      background="bg"
      overlay={p.layers.map((layer, i) => {
        // Tag the middle of the layer's visible part inside the safe area, above the caption band.
        const [, y0] = project(cam, [0, tops[i]]);
        const [, y1] = project(cam, [0, tops[i] + layer.thickness]);
        const lo = Math.max(y0, SAFE.top);
        const hi = Math.min(y1, SAFE.bottom - CAPTION_BAND);
        if (slide(i) < -0.02 || hi - lo < MIN_TAG_SPAN) return null;
        const sy = (lo + hi) / 2;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: SAFE.left * width,
              top: sy * height,
              translate: "0 -50%",
              fontFamily: FONTS[tokens.label.font].family,
              fontWeight: FONTS[tokens.label.font].weight,
              fontSize: 24,
              color: paint("label"),
              textShadow: textOutline(tokens.ui.kit, tokens.outline.color, 4),
            }}
          >
            {layer.name.toUpperCase()}
          </div>
        );
      })}
    >
      <PixelCanvas
        outline={false}
        name="bands"
        draw={(ctx, { w, h, unit }) => {
          ctx.fillStyle = paint("bg");
          ctx.fillRect(0, 0, w, h);
          const y0 = p.top * h;
          if (p.surface) {
            const g = ctx.createLinearGradient(0, 0, 0, y0);
            g.addColorStop(0, paint(p.surface, 1));
            g.addColorStop(1, paint(p.surface, -1));
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, y0);
          }
          p.layers.forEach((layer, i) => {
            const top = tops[i] * h;
            const bottom =
              i === p.layers.length - 1 ? h : top + layer.thickness * h;
            const dx = slide(i) * w;
            const wave = (x: number) =>
              Math.sin(x / (14 * unit) + i * 1.7 + t * 0.8) * p.wave * unit;
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(dx, bottom);
            for (let x = 0; x <= w; x += Math.max(1, unit))
              ctx.lineTo(dx + x, top + wave(x));
            ctx.lineTo(dx + w, bottom);
            ctx.closePath();
            const g = ctx.createLinearGradient(0, top, 0, bottom);
            g.addColorStop(0, paint(layer.color, 1));
            g.addColorStop(0.35, paint(layer.color, 0));
            g.addColorStop(1, paint(layer.color, -1));
            ctx.fillStyle = g;
            ctx.fill();
            ctx.clip();
            texture(ctx, paint, layer.color, {
              x: dx,
              y: top,
              w,
              h: bottom - top,
              unit,
            });
            ctx.restore();
          });
        }}
      />
      <Assets assets={scene.assets} t={t} />
    </SceneShell>
  );
};
