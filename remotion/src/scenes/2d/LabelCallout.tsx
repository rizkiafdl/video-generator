import { project } from "../../camera";
import { PixelCanvas } from "../../pixel/PixelCanvas";
import { drawBackground } from "../../pixel/patterns";
import { useStyle } from "../../style/context";
import { wordFrame } from "../../timing";
import {
  Assets,
  SceneShell,
  useSceneClock,
  type TemplateProps,
} from "../SceneShell";

/** Hero asset(s) with callout labels; each anchor gets a pulse ring when its label appears. */
export const LabelCallout: React.FC<TemplateProps<"labelCallout">> = ({
  scene,
  timing,
}) => {
  const { frame, t, cam } = useSceneClock(scene, timing);
  const { paint } = useStyle();
  const p = scene.props;

  return (
    <SceneShell
      scene={scene}
      timing={timing}
      cam={cam}
      background={p.background}
      overlay={
        p.rings && (
          <PixelCanvas
            name="rings"
            draw={(ctx, { w, h, unit }) => {
              ctx.strokeStyle = paint("accent");
              ctx.lineWidth = Math.max(1, Math.round(unit));
              for (const label of scene.labels) {
                const local = frame - wordFrame(timing, label.atWord);
                if (local < 0) continue;
                const [sx, sy] = project(cam, label.anchor);
                const r =
                  (local < 12
                    ? 4 + local * 2
                    : 10 + ((local - 12) % 16) * 0.5) * unit;
                ctx.beginPath();
                ctx.arc(sx * w, sy * h, r, 0, Math.PI * 2);
                ctx.stroke();
              }
            }}
          />
        )
      }
    >
      <PixelCanvas
        outline={false}
        name="background"
        draw={drawBackground(paint, p.background, "grid", t)}
      />
      <Assets assets={scene.assets} t={t} />
    </SceneShell>
  );
};
