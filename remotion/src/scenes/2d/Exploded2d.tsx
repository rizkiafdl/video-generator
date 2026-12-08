import { interpolate } from "remotion";
import { PixelCanvas } from "../../pixel/PixelCanvas";
import { drawBackground } from "../../pixel/patterns";
import { useStyle } from "../../style/context";
import {
  Assets,
  SceneShell,
  useSceneClock,
  type TemplateProps,
} from "../SceneShell";

/**
 * Parts (scene.assets, in order) start stacked at their placements, then
 * separate along `axis`. Put label anchors on the parts' exploded positions.
 */
export const Exploded2d: React.FC<TemplateProps<"exploded2d">> = ({
  scene,
  timing,
}) => {
  const { frame, t, cam } = useSceneClock(scene, timing);
  const { paint, ease } = useStyle();
  const p = scene.props;
  const start = p.startAt * timing.durationInFrames;
  const progress = interpolate(
    frame,
    [start, start + timing.durationInFrames * 0.35],
    [0, 1],
    {
      easing: ease,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    },
  );
  const n = scene.assets.length;
  const shift = (i: number) => (i - (n - 1) / 2) * p.spread * progress;
  const cx = n ? scene.assets.reduce((s, a) => s + a.x, 0) / n : 0.5;
  const cy = n ? scene.assets.reduce((s, a) => s + a.y, 0) / n : 0.5;

  return (
    <SceneShell
      scene={scene}
      timing={timing}
      cam={cam}
      background={p.background}
    >
      <PixelCanvas
        outline={false}
        name="background"
        draw={drawBackground(paint, p.background, "grid", t)}
      />
      {p.guides && progress > 0 && (
        <PixelCanvas
          name="guide"
          outline={false}
          draw={(ctx, { w, h, unit }) => {
            ctx.strokeStyle = paint("accent");
            ctx.lineWidth = Math.max(1, Math.round(unit));
            ctx.setLineDash([4 * unit, 3 * unit]);
            const reach = (n / 2) * p.spread * progress + 0.08;
            ctx.beginPath();
            if (p.axis === "y") {
              ctx.moveTo(cx * w, (cy - reach) * h);
              ctx.lineTo(cx * w, (cy + reach) * h);
            } else {
              ctx.moveTo((cx - reach) * w, cy * h);
              ctx.lineTo((cx + reach) * w, cy * h);
            }
            ctx.stroke();
          }}
        />
      )}
      <Assets
        assets={scene.assets}
        t={t}
        offset={(i) => (p.axis === "y" ? { y: shift(i) } : { x: shift(i) })}
      />
    </SceneShell>
  );
};
