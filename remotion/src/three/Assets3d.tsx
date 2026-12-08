import { useMemo } from "react";
import type { AnyAsset3d } from "../assets/defineAsset";
import { resolveAsset } from "../registry/assets";
import type { AssetPlacement } from "../schema/storyboard";
import { useStyle } from "../style/context";
import { useStage } from "./ThreeStage";

const DEG = Math.PI / 180;

/** Magenta cube: the asset is missing or is not a 3D asset. */
const Missing: React.FC = () => (
  <mesh>
    <boxGeometry args={[1, 1, 1]} />
    <meshBasicMaterial color="#FF00FF" />
  </mesh>
);

const Placed: React.FC<{ placement: AssetPlacement }> = ({ placement }) => {
  const style = useStyle();
  const stage = useStage();
  const found = resolveAsset(placement.name, style.tokens.name);
  const def: AnyAsset3d | null = found?.kind === "3d" ? found : null;
  const props = useMemo(
    () => (def ? def.schema.parse(placement.props) : null),
    [def, placement.props],
  );
  const s = placement.scale;
  return (
    <group
      position={placement.at}
      rotation={[
        placement.turn[0] * DEG,
        placement.turn[1] * DEG,
        placement.turn[2] * DEG,
      ]}
      scale={[placement.flip ? -s : s, s, s]}
    >
      {def && props ? (
        <def.Component p={props} env={{ t: stage.t, explode: stage.explode }} />
      ) : (
        <Missing />
      )}
    </group>
  );
};

/**
 * The scene's 3D assets, turned around y by `spin` radians (the template's
 * subject turn). Same transform as `placementMatrix()` in scenes/3d/motion.ts.
 */
export const Assets3d: React.FC<{
  assets: AssetPlacement[];
  spin: number;
}> = ({ assets, spin }) => (
  <group rotation={[0, spin, 0]}>
    {assets.map((a, i) => (
      <Placed key={i} placement={a} />
    ))}
  </group>
);
