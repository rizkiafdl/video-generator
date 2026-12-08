import { createContext, useContext } from "react";
import { getRemotionEnvironment, useVideoConfig } from "remotion";
import type { Cam2d } from "../../camera";
import { PixelCanvas } from "../../pixel/PixelCanvas";
import { drawBackground } from "../../pixel/patterns";
import { useStyle } from "../../style/context";
import { Assets3d } from "../../three/Assets3d";
import { projectPoint, type CamPose } from "../../three/camera3d";
import { useTheatreCamera } from "../../three/adapters/theatre";
import { ThreeStage } from "../../three/ThreeStage";
import type { SceneTiming } from "../../timing";
import { TitleCard } from "../../ui/TitleCard";
import { SceneShell, useSceneClock } from "../SceneShell";
import {
  anchorWorld,
  autoCamera,
  baseCameraKey,
  cutAt,
  explodeAt,
  progressAt,
  spinAt,
  type Scene3d,
} from "./motion";

/** The project being rendered (3D scenes need its slug for Theatre.js and physics bakes). */
export const ProjectContext = createContext<{ slug: string }>({ slug: "" });

const FLAT: Cam2d = { zoom: 1, focus: [0.5, 0.5] };

/** Pose of a 3D scene's camera this frame: Theatre.js in "theatre" mode, else auto. */
export const useCamera3d = (scene: Scene3d, timing: SceneTiming): CamPose => {
  const { slug } = useContext(ProjectContext);
  const { frame } = useSceneClock(scene, timing);
  const { fps } = useVideoConfig();
  const { ease } = useStyle();
  const u = progressAt(frame, timing.durationInFrames);
  const auto = autoCamera(scene, u, ease);
  const theatre = useTheatreCamera({
    enabled: scene.camera.mode === "theatre",
    slug,
    sceneId: scene.id,
    base: baseCameraKey(scene, ease),
    seconds: frame / fps,
  });
  return theatre ?? auto;
};

/**
 * Common frame of every 3D template: 2D backdrop, the 3D stage with the
 * scene's assets (+ template extras), optional headline, and labels whose 3D
 * anchors are projected through this frame's camera.
 */
export const Scene3dShell: React.FC<{
  scene: Scene3d;
  timing: SceneTiming;
  extra?: React.ReactNode;
  overlay?: React.ReactNode;
}> = ({ scene, timing, extra, overlay }) => {
  const { frame, t } = useSceneClock(scene, timing);
  const { width, height } = useVideoConfig();
  const { paint, ease } = useStyle();
  const p = scene.props;
  const u = progressAt(frame, timing.durationInFrames);
  const pose = useCamera3d(scene, timing);
  const cut = cutAt(scene, u, ease);
  const explode = explodeAt(scene, u, ease);
  const spin = spinAt(scene, u);
  const env = getRemotionEnvironment();

  return (
    <SceneShell
      scene={scene}
      timing={timing}
      cam={FLAT}
      background={p.background}
      anchorOf={(i) => {
        const world = anchorWorld(scene, scene.labels[i], u, ease);
        if (!world) return scene.labels[i].anchor;
        return projectPoint(pose, width / height, world);
      }}
      overlay={
        <>
          <TitleCard text={p.headline} y={0.2} />
          <TitleCard
            text={p.sub}
            y={0.3}
            appearAt={6}
            sizeScale={0.4}
            color="accent"
            shadow="bg"
          />
          {scene.camera.mode === "theatre" &&
            env.isStudio &&
            !env.isRendering && (
              <div
                style={{
                  position: "absolute",
                  left: 16,
                  bottom: 16,
                  padding: "8px 12px",
                  background: "rgba(0,0,0,0.6)",
                  color: "#fff",
                  fontFamily: "monospace",
                  fontSize: 22,
                }}
              >
                THEATRE CAMERA · sheet {scene.id} · object Camera
              </div>
            )}
          {overlay}
        </>
      }
    >
      <PixelCanvas
        outline={false}
        name="background"
        draw={drawBackground(paint, p.background, p.pattern, t)}
      />
      <ThreeStage
        pose={pose}
        light={p.light}
        cut={
          scene.template === "cutaway3d" && cut !== null
            ? { axis: scene.props.axis, offset: cut }
            : null
        }
        t={t}
        explode={explode}
      >
        <Assets3d assets={scene.assets} spin={spin} />
        {extra}
      </ThreeStage>
    </SceneShell>
  );
};
