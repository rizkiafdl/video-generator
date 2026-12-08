import { interpolate, random } from "remotion";
import { PixelCanvas } from "../../pixel/PixelCanvas";
import { drawBackground } from "../../pixel/patterns";
import { useStyle } from "../../style/context";
import {
  Assets,
  SceneShell,
  useSceneClock,
  type TemplateProps,
} from "../SceneShell";

const SPEED_LINES = 28;

/**
 * Camera push-in on `camera.focus` from zoom[0] to zoom[1]. Speed lines while
 * zooming; with `camera.slowmo` the SLOW-MO tag shows and motion slows down.
 */
export const ZoomIn: React.FC<TemplateProps<"zoomIn">> = ({
  scene,
  timing,
}) => {
  const { frame, t, cam } = useSceneClock(scene, timing);
  const { paint } = useStyle();
  const p = scene.props;
  const lines = interpolate(
    frame,
    [0, timing.durationInFrames * 0.35],
    [1, 0],
    {
      extrapolateRight: "clamp",
    },
  );

  return (
    <SceneShell
      scene={scene}
      timing={timing}
      cam={cam}
      background={p.background}
      overlay={
        <PixelCanvas
          name="speed lines + vignette"
          outline={false}
          draw={(ctx, { w, h, unit }) => {
            if (p.vignette) {
              const g = ctx.createRadialGradient(
                w / 2,
                h / 2,
                h * 0.35,
                w / 2,
                h / 2,
                h * 0.62,
              );
              g.addColorStop(0, "rgba(0,0,0,0)");
              g.addColorStop(1, paint("bg", -1));
              ctx.fillStyle = g;
              ctx.fillRect(0, 0, w, h);
            }
            if (lines <= 0 || scene.camera.zoom[1] <= scene.camera.zoom[0])
              return;
            ctx.strokeStyle = paint("label");
            ctx.lineWidth = Math.max(1, unit);
            for (let i = 0; i < SPEED_LINES; i++) {
              const a = random(`speed-a-${i}`) * Math.PI * 2;
              const r0 =
                h * (0.3 + 0.25 * random(`speed-r-${i}`)) +
                (frame % 6) * 4 * unit;
              const len = h * 0.12 * lines;
              ctx.beginPath();
              ctx.moveTo(w / 2 + Math.cos(a) * r0, h / 2 + Math.sin(a) * r0);
              ctx.lineTo(
                w / 2 + Math.cos(a) * (r0 + len),
                h / 2 + Math.sin(a) * (r0 + len),
              );
              ctx.stroke();
            }
          }}
        />
      }
    >
      <PixelCanvas
        outline={false}
        name="background"
        draw={drawBackground(paint, p.background, "radial", t)}
      />
      <Assets assets={scene.assets} t={t} />
    </SceneShell>
  );
};
