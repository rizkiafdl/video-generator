import { PerspectiveCamera } from "@react-three/drei";
import { ThreeCanvas } from "@remotion/three";
import { createContext, useContext, useMemo } from "react";
import { useVideoConfig } from "remotion";
import { Vector2, Vector3, type BufferGeometry } from "three";
import type { PaletteKey } from "../schema/tokens";
import { useStyle } from "../style/context";
import { FAR, lookQuaternion, NEAR, type CamPose, type Vec3 } from "./camera3d";
import { hullOf } from "./geometry";
import { makeStageMaterials, type StageMaterials } from "./materials";

/**
 * 3D context for assets: materials by palette key, scene time `t` (seconds,
 * slowed in slow-mo) and the explode amount set by the template.
 */
export type Stage = {
  materials: StageMaterials;
  outline: boolean;
  t: number;
  explode: number;
};
const StageContext = createContext<Stage | null>(null);

export const useStage = (): Stage => {
  const s = useContext(StageContext);
  if (!s) throw new Error("useStage() must be used inside <ThreeStage>");
  return s;
};

const AXES: Record<"x" | "y" | "z", Vector3> = {
  x: new Vector3(1, 0, 0),
  y: new Vector3(0, 1, 0),
  z: new Vector3(0, 0, 1),
};

/**
 * `ThreeCanvas` + the style's 3D look (SPEC §8 ThreeStage):
 * - renders at 1/`postfx3d.pixelate` resolution, upscaled nearest-neighbour
 *   (pixelate ≤ 1 = full resolution with antialiasing: smooth styles);
 * - palette-exact toon materials + 1-art-pixel outline hulls (materials.ts);
 * - transparent background, so the scene's 2D backdrop shows through.
 * The camera pose, light, cut and explode come in as props computed from the
 * frame; nothing in here keeps time (SPEC §4).
 */
export const ThreeStage: React.FC<{
  pose: CamPose;
  light: Vec3;
  cut?: { axis: "x" | "y" | "z"; offset: number } | null;
  t: number;
  explode?: number;
  children: React.ReactNode;
}> = ({ pose, light, cut = null, t, explode = 0, children }) => {
  const { width, height } = useVideoConfig();
  const style = useStyle();
  const px = Math.max(1, style.tokens.postfx3d.pixelate);
  const materials = useMemo(() => makeStageMaterials(style), [style]);
  // Uniforms are a pure function of this frame's props.
  materials.update({
    light: new Vector3(...light),
    cut: cut ? { normal: AXES[cut.axis], offset: cut.offset } : null,
    res: new Vector2(Math.round(width / px), Math.round(height / px)),
  });
  const stage = useMemo(
    () => ({
      materials,
      outline: style.tokens.outline.width > 0,
      t,
      explode,
    }),
    [materials, style.tokens.outline.width, t, explode],
  );

  return (
    <ThreeCanvas
      width={width}
      height={height}
      dpr={1 / px}
      linear
      flat
      gl={{ antialias: px === 1, alpha: true }}
      onCreated={({ gl }) => {
        gl.localClippingEnabled = true;
        gl.setClearColor(0x000000, 0);
        if (px > 1) gl.domElement.style.imageRendering = "pixelated";
      }}
      style={{ position: "absolute", inset: 0 }}
    >
      <PerspectiveCamera
        makeDefault
        position={pose.position}
        quaternion={lookQuaternion(pose)}
        fov={pose.fov}
        near={NEAR}
        far={FAR}
      />
      <StageContext.Provider value={stage}>{children}</StageContext.Provider>
    </ThreeCanvas>
  );
};

const CutContext = createContext(true);

/** Parts inside are not clipped by a cutaway (e.g. a gearset inside a shell). */
export const Whole: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => <CutContext.Provider value={false}>{children}</CutContext.Provider>;

/**
 * A mesh in a palette color, with the style outline. Use it for every visible
 * part of a 3D asset so it reskins and stays inside the closed palette.
 */
export const Solid: React.FC<{
  geometry: BufferGeometry;
  color: PaletteKey;
  position?: Vec3;
  rotation?: Vec3;
  scale?: number | Vec3;
  outline?: boolean;
  /** false = a cutaway plane does not clip this part (inner parts stay whole). Default: inherited from <Whole>, else true. */
  cut?: boolean;
}> = ({ geometry, color, position, rotation, scale, outline = true, cut }) => {
  const stage = useStage();
  const inherited = useContext(CutContext);
  if (cut === undefined) cut = inherited;
  const m = cut ? stage.materials : stage.materials.whole;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={geometry} material={m.fill[color]} />
      {outline && stage.outline && (
        <mesh geometry={hullOf(geometry)} material={m.hull} />
      )}
    </group>
  );
};
