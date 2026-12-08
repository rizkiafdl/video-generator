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

/** Closing card: recap headline, assets, blinking call to action. */
export const Outro: React.FC<TemplateProps<"outro">> = ({ scene, timing }) => {
  const { frame, t, cam } = useSceneClock(scene, timing);
  const { paint } = useStyle();
  const p = scene.props;
  const blink = frame % 24 < 16;

  return (
    <SceneShell
      scene={scene}
      timing={timing}
      cam={cam}
      background={p.background}
      overlay={
        <>
          <TitleCard text={p.headline} y={0.22} />
          {blink && (
            <TitleCard
              text={`> ${p.cta}`}
              y={0.64}
              appearAt={8}
              sizeScale={0.4}
              color="accent"
              shadow="bg"
            />
          )}
        </>
      }
    >
      <PixelCanvas
        outline={false}
        name="background"
        draw={drawBackground(paint, p.background, "stripes", t)}
      />
      <Assets assets={scene.assets} t={t} />
    </SceneShell>
  );
};
