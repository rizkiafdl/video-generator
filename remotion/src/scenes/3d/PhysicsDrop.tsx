import { useContext } from "react";
import { getRemotionEnvironment, useVideoConfig } from "remotion";
import { PHYSICS } from "../../registry/physics";
import {
  bakeStatus,
  bodyAt,
  initialBodies,
  staticBoxes,
  type BodySpec,
} from "../../three/adapters/physics";
import { ball, box, cyl } from "../../three/geometry";
import { Solid } from "../../three/ThreeStage";
import { useSceneClock, type TemplateProps } from "../SceneShell";
import { ProjectContext, Scene3dShell } from "./Scene3d";

const bodyGeometry = (b: BodySpec) =>
  b.shape === "box"
    ? box(b.size[0], b.size[1], b.size[2])
    : b.shape === "ball"
      ? ball(b.size[0] / 2)
      : cyl(b.size[0] / 2, b.size[0] / 2, b.size[1], 16);

/**
 * Physics drop (SPEC §8): bodies fall and settle. The motion is a Rapier bake
 * (`npm run bake <slug>`), read by frame, so scrubbing either way is identical.
 */
export const PhysicsDrop: React.FC<TemplateProps<"physicsDrop">> = ({
  scene,
  timing,
}) => {
  const { slug } = useContext(ProjectContext);
  const { t } = useSceneClock(scene, timing);
  const { fps } = useVideoConfig();
  const p = scene.props;
  const bake = PHYSICS[slug]?.[scene.id] ?? null;
  const status = bakeStatus(bake, p, fps);
  const bodies = initialBodies(p);
  const usable = status === "fresh" ? bake : null;
  const env = getRemotionEnvironment();

  const extra = (
    <>
      {staticBoxes(p).map((b, i) => {
        const isFloor = i === 0;
        if (isFloor && !p.floor) return null;
        return (
          <Solid
            key={i}
            geometry={box(...b.size)}
            color={isFloor ? p.floor! : p.trayColor}
            position={b.center}
            outline={!isFloor}
          />
        );
      })}
      {bodies.map((b, i) => {
        const pose = bodyAt(usable, b, i, t * fps);
        return (
          <group key={i} position={pose.position} quaternion={pose.quaternion}>
            <Solid geometry={bodyGeometry(b)} color={b.color} />
          </group>
        );
      })}
    </>
  );

  return (
    <Scene3dShell
      scene={scene}
      timing={timing}
      extra={extra}
      overlay={
        status !== "fresh" &&
        env.isStudio &&
        !env.isRendering && (
          <div
            style={{
              position: "absolute",
              right: 16,
              top: 120,
              padding: "10px 14px",
              background: "rgba(255, 0, 255, 0.85)",
              color: "#000",
              fontFamily: "monospace",
              fontSize: 24,
              lineHeight: 1.3,
              textAlign: "right",
            }}
          >
            <div>
              PHYSICS {status.toUpperCase()}: {scene.id}
            </div>
            <div>npm run bake {slug}</div>
          </div>
        )
      }
    />
  );
};
