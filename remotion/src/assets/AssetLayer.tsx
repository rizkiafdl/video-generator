import { useMemo } from "react";
import { AbsoluteFill } from "remotion";
import { PixelCanvas } from "../pixel/PixelCanvas";
import { resolveAsset } from "../registry/assets";
import type { AssetPlacement } from "../schema/storyboard";
import { useStyle } from "../style/context";

/**
 * Draws one manifest asset on its own pixel layer.
 * `offset` lets templates move the asset (e.g. exploded2d) without editing the placement.
 */
export const AssetLayer: React.FC<{
  placement: AssetPlacement;
  t: number;
  offset?: { x?: number; y?: number; scale?: number; rotate?: number };
}> = ({ placement, t, offset }) => {
  const style = useStyle();
  const def = resolveAsset(placement.name, style.tokens.name);
  const props = useMemo(
    () => def?.schema.parse(placement.props) as Record<string, unknown>,
    [def, placement.props],
  );

  if (!def || def.kind !== "2d") {
    return (
      <AbsoluteFill
        style={{
          left: `${placement.x * 100}%`,
          top: `${placement.y * 100}%`,
          width: 260,
          height: 120,
          translate: "-50% -50%",
          background: "#FF00FF",
          color: "#000",
          fontSize: 28,
          padding: 12,
        }}
      >
        {def ? "3d asset in a 2d scene" : "missing asset"}: {placement.name}
      </AbsoluteFill>
    );
  }

  return (
    <PixelCanvas
      name={placement.name}
      draw={(ctx, { w, h, unit }) => {
        ctx.translate(
          (placement.x + (offset?.x ?? 0)) * w,
          (placement.y + (offset?.y ?? 0)) * h,
        );
        ctx.rotate(
          ((placement.rotate + (offset?.rotate ?? 0)) * Math.PI) / 180,
        );
        const s = unit * placement.scale * (offset?.scale ?? 1);
        ctx.scale(placement.flip ? -s : s, s);
        def.draw(ctx, props, { t, paint: style.paint, tokens: style.tokens });
      }}
    />
  );
};
