import { random } from "remotion";
import { PixelCanvas } from "../../pixel/PixelCanvas";
import { drawBackground } from "../../pixel/patterns";
import { useStyle } from "../../style/context";
import {
  Assets,
  SceneShell,
  useSceneClock,
  type TemplateProps,
} from "../SceneShell";

const DIRS = {
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
} as const;

/**
 * Seeded particle field (cells / bubbles / sparks). Each particle's position is
 * a closed-form function of t and its seeded id, so frames render in any order.
 */
export const Particles: React.FC<TemplateProps<"particles">> = ({
  scene,
  timing,
}) => {
  const { frame, t, cam } = useSceneClock(scene, timing);
  const { paint } = useStyle();
  const p = scene.props;
  const [dx, dy] = DIRS[p.direction];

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
        draw={drawBackground(paint, p.background, "radial", t)}
      />
      <PixelCanvas
        name="particles"
        draw={(ctx, { w, h, unit }) => {
          for (let i = 0; i < p.count; i++) {
            const r = (k: string) => random(`${p.seed}-${k}-${i}`);
            const along = (r("a") + t * p.speed * (0.06 + 0.12 * r("v"))) % 1;
            const across = r("c") + Math.sin(t * 2 + i) * 0.01;
            const u = along * 1.2 - 0.1;
            const x = (dx !== 0 ? (dx > 0 ? u : 1 - u) : across) * w;
            const y = (dy !== 0 ? (dy > 0 ? u : 1 - u) : across) * h;
            const size = (0.6 + r("s") * 0.8) * unit;
            if (p.kind === "cells") {
              ctx.save();
              ctx.translate(x, y);
              ctx.rotate(r("rot") * Math.PI + t * 0.6 * (r("spin") - 0.5));
              ctx.fillStyle = paint(p.color, 0);
              ctx.beginPath();
              ctx.ellipse(0, 0, 7 * size, 5 * size, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.fillStyle = paint(p.color, -1);
              ctx.beginPath();
              ctx.ellipse(0, 0, 3.5 * size, 2.2 * size, 0, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            } else if (p.kind === "bubbles") {
              ctx.strokeStyle = paint(p.color, 1);
              ctx.lineWidth = Math.max(1, unit);
              ctx.beginPath();
              ctx.arc(x, y, 4 * size, 0, Math.PI * 2);
              ctx.stroke();
              ctx.fillStyle = paint("label");
              ctx.fillRect(
                Math.round(x - 1.5 * size),
                Math.round(y - 1.5 * size),
                Math.ceil(unit),
                Math.ceil(unit),
              );
            } else if ((frame + i) % 6 < 4) {
              ctx.fillStyle = paint(p.color, 1);
              ctx.fillRect(
                Math.round(x),
                Math.round(y),
                Math.ceil(2 * size),
                Math.ceil(2 * size),
              );
            }
          }
        }}
      />
      <Assets assets={scene.assets} t={t} />
    </SceneShell>
  );
};
