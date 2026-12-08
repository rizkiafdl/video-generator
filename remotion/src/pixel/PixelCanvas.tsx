import { createContext, useContext, useLayoutEffect, useRef } from "react";
import type { Cam2d } from "../camera";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { useStyle } from "../style/context";
import { buildLut, postprocess } from "./quantize";

/** Assets and templates draw in a 270-wide reference space, whatever the pixelScale. */
export const REF_WIDTH = 270;

export type DrawFn = (
  ctx: CanvasRenderingContext2D,
  size: { w: number; h: number; unit: number },
) => void;

/**
 * Camera of the world layer around this canvas (set by SceneShell). The zoom is
 * applied inside the draw, not as a CSS transform: a CSS-scaled canvas is
 * filtered by the compositor (off-palette blends) and would mix pixel sizes.
 * Pixels stay pixelScale wide at every zoom.
 */
export const WorldCamera = createContext<Cam2d | null>(null);

/**
 * One full-frame 2D layer drawn at 1/pixelScale resolution, snapped to the
 * closed palette and upscaled with nearest-neighbour. `draw` runs on every
 * render and must be a pure function of its inputs (SPEC §4).
 * `unit` = canvas pixels per reference pixel (REF_WIDTH space).
 */
export const PixelCanvas: React.FC<{
  draw: DrawFn;
  /** Grow the style outline around opaque shapes (off for full-frame backgrounds). */
  outline?: boolean;
  name?: string;
}> = ({ draw, outline = true, name }) => {
  const { width, height } = useVideoConfig();
  const style = useStyle();
  const { pixelScale, raster2d, shading } = style.tokens;
  const w = Math.round(width / pixelScale);
  const h = Math.round(height / pixelScale);
  const ref = useRef<HTMLCanvasElement>(null);
  const cam = useContext(WorldCamera);

  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d", { willReadFrequently: true });
    if (!canvas || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (cam && cam.zoom !== 1) {
      const [fx, fy] = [cam.focus[0] * w, cam.focus[1] * h];
      ctx.translate(fx, fy);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-fx, -fy);
    }
    draw(ctx, { w, h, unit: w / REF_WIDTH });
    ctx.restore();
    if (!raster2d.quantize) return;
    const img = ctx.getImageData(0, 0, w, h);
    postprocess(img, buildLut(style.palette), {
      dither: shading.dither,
      outline: outline ? style.tokens.outline : null,
    });
    ctx.putImageData(img, 0, 0);
  });

  return (
    <AbsoluteFill>
      <canvas
        ref={ref}
        data-layer={name}
        width={w}
        height={h}
        style={{ width: "100%", height: "100%", imageRendering: "pixelated" }}
      />
    </AbsoluteFill>
  );
};
