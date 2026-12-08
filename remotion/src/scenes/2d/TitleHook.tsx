import { AbsoluteFill, random } from "remotion";
import { PixelCanvas } from "../../pixel/PixelCanvas";
import { drawBackground } from "../../pixel/patterns";
import { useStyle } from "../../style/context";
import { TitleCard } from "../../ui/TitleCard";
import {
  Assets,
  SceneShell,
  useSceneClock,
  type TemplateProps,
} from "../SceneShell";

const SHAKE_FRAMES = 8;

/** Hook scene (SPEC §8): impact flash, shake, hero assets pop in, big headline. */
export const TitleHook: React.FC<TemplateProps<"titleHook">> = ({
  scene,
  timing,
}) => {
  const { frame, t, cam } = useSceneClock(scene, timing);
  const { paint } = useStyle();
  const p = scene.props;

  const shaking = p.shake && frame < SHAKE_FRAMES;
  const amp = shaking ? 0.025 * (1 - frame / SHAKE_FRAMES) : 0;
  const dx = (random(`hook-x-${frame}`) - 0.5) * amp;
  const dy = (random(`hook-y-${frame}`) - 0.5) * amp;
  const pop = frame < 2 ? 0.3 : frame < 4 ? 1.15 : 1;

  return (
    <SceneShell
      scene={scene}
      timing={timing}
      cam={cam}
      background={p.background}
      overlay={
        <>
          <TitleCard text={p.headline} y={0.24} />
          <TitleCard
            text={p.sub}
            y={0.36}
            appearAt={6}
            sizeScale={0.4}
            color="accent"
            shadow="bg"
          />
          {frame === 0 && (
            <AbsoluteFill style={{ backgroundColor: paint("label") }} />
          )}
        </>
      }
    >
      <PixelCanvas
        outline={false}
        name="background"
        draw={drawBackground(paint, p.background, p.pattern, t)}
      />
      <Assets
        assets={scene.assets}
        t={t}
        offset={() => ({ x: dx, y: dy, scale: pop })}
      />
    </SceneShell>
  );
};
