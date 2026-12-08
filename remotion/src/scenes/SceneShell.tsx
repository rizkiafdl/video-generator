import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { AssetLayer } from "../assets/AssetLayer";
import { camera2d, type Cam2d } from "../camera";
import { WorldCamera } from "../pixel/PixelCanvas";
import type { AssetPlacement, Scene } from "../schema/storyboard";
import type { PaletteKey } from "../schema/tokens";
import { useStyle } from "../style/context";
import { wordFrame, type SceneTiming } from "../timing";
import { Label } from "../ui/Label";
import { SlowMoTag } from "../ui/SlowMoTag";

export type TemplateProps<N extends Scene["template"]> = {
  scene: Extract<Scene, { template: N }>;
  timing: SceneTiming;
};

/** Scene clock: local frame, motion time `t` (slowed in slow-mo), 2D camera. */
export const useSceneClock = (scene: Scene, timing: SceneTiming) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { tokens, ease } = useStyle();
  const rate = scene.camera.slowmo ? tokens.camera.slowmoRate : 1;
  const cam = camera2d(scene.camera, frame, timing.durationInFrames, {
    ease,
    maxZoom: tokens.camera.maxZoom,
  });
  return { frame, t: (frame / fps) * rate, cam };
};

/**
 * Common scene frame: background color, the world layers (PixelCanvases that
 * apply the camera in their draw), then screen-space overlay, labels and the slow-mo tag on top.
 */
export const SceneShell: React.FC<{
  scene: Scene;
  timing: SceneTiming;
  cam: Cam2d;
  background: PaletteKey;
  children: React.ReactNode;
  overlay?: React.ReactNode;
}> = ({ scene, timing, cam, background, children, overlay }) => {
  const { paint } = useStyle();
  return (
    <AbsoluteFill
      style={{ backgroundColor: paint(background), overflow: "hidden" }}
    >
      <WorldCamera.Provider value={cam}>{children}</WorldCamera.Provider>
      {overlay}
      {scene.labels.map((label, i) => (
        <Label
          key={i}
          label={label}
          cam={cam}
          appearAt={wordFrame(timing, label.atWord)}
        />
      ))}
      {scene.camera.slowmo && <SlowMoTag />}
    </AbsoluteFill>
  );
};

export const Assets: React.FC<{
  assets: AssetPlacement[];
  t: number;
  offset?: (i: number) => React.ComponentProps<typeof AssetLayer>["offset"];
}> = ({ assets, t, offset }) => (
  <>
    {assets.map((a, i) => (
      <AssetLayer key={i} placement={a} t={t} offset={offset?.(i)} />
    ))}
  </>
);
