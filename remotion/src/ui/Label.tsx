import { useCurrentFrame, useVideoConfig } from "remotion";
import { project, type Cam2d } from "../camera";
import type { Label as LabelData } from "../schema/storyboard";
import { useStyle } from "../style/context";
import { FONTS } from "../style/fonts";
import {
  CLEAN_LABEL_IN,
  LABEL_BORDER,
  LABEL_GAP,
  LABEL_PAD,
  layoutLabel,
} from "./layout";
import { applyCase, boxShadow, popIn } from "./textStyle";

/**
 * 2-line callout (SPEC §8 labelCallout): anchor, leader line, boxed text.
 * Appears at `appearAt` (scene-local frame of its atWord). The style's UI kit
 * sets the look: pixel = square anchor, hard shadow, stepped pop + typewriter;
 * clean = round anchor, soft shadow, rounded box, eased fade.
 */
export const Label: React.FC<{
  label: LabelData;
  cam: Cam2d;
  appearAt: number;
  /** Anchor already on screen (frame fractions), e.g. projected from 3D. Overrides `cam`. */
  screen?: [number, number];
}> = ({ label, cam, appearAt, screen }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const { tokens, paint } = useStyle();
  const local = frame - appearAt;
  if (local < 0) return null;

  const t = tokens.label;
  const text = applyCase(label.text, t.case);
  const sub = t.lines > 1 ? applyCase(label.sub, t.case) : "";
  const [sx, sy] = screen ?? project(cam, label.anchor);
  const layout = layoutLabel({
    anchor: [sx * width, sy * height],
    text,
    sub,
    side: label.side,
    dy: label.dy,
    font: t.font,
    size: t.size,
    subSize: t.subSize,
    width,
    height,
  });

  const kit = tokens.ui.kit;
  const pixel = kit === "pixel";
  // Keep in sync with labelTypeFrames(). pixel: stepped motion reads as retro.
  const { scale, opacity } = popIn(kit, local, {
    from: 0.6,
    overshoot: 1.08,
    frames: CLEAN_LABEL_IN,
  });
  const line = pixel
    ? Math.min(1, local / 4)
    : Math.min(1, local / (CLEAN_LABEL_IN * 0.6));
  const mainChars = pixel
    ? Math.min(text.length, Math.floor(local * 2) + 1)
    : text.length;
  const subChars = pixel
    ? Math.max(
        0,
        Math.min(sub.length, Math.floor((local - text.length / 2 - 2) * 2)),
      )
    : sub.length;
  const radius = tokens.ui.radius;
  const [ax, ay] = layout.anchor;
  const [jx, jy] = layout.joint;
  const lx = ax + (jx - ax) * line;
  const ly = ay + (jy - ay) * line;
  const dash = t.leaderLine === "dashed" ? "14 10" : undefined;
  const ink = tokens.outline.color;

  return (
    <>
      <svg
        width={width}
        height={height}
        style={{ position: "absolute", inset: 0, opacity }}
      >
        {t.leaderLine !== "none" && (
          <>
            <line
              x1={ax}
              y1={ay}
              x2={lx}
              y2={ly}
              stroke={ink}
              strokeWidth={pixel ? 10 : 8}
              strokeDasharray={dash}
              strokeLinecap={pixel ? "butt" : "round"}
            />
            <line
              x1={ax}
              y1={ay}
              x2={lx}
              y2={ly}
              stroke={paint("label")}
              strokeWidth={4}
              strokeDasharray={dash}
              strokeLinecap={pixel ? "butt" : "round"}
            />
          </>
        )}
        {pixel ? (
          <rect
            x={ax - 10}
            y={ay - 10}
            width={20}
            height={20}
            fill={paint("accent")}
            stroke={ink}
            strokeWidth={4}
          />
        ) : (
          <>
            <circle
              cx={ax}
              cy={ay}
              r={20}
              fill="none"
              stroke={paint("accent")}
              strokeOpacity={0.45}
              strokeWidth={4}
            />
            <circle
              cx={ax}
              cy={ay}
              r={10}
              fill={paint("accent")}
              stroke={ink}
              strokeWidth={4}
            />
          </>
        )}
      </svg>
      <div
        style={{
          position: "absolute",
          left: layout.box.x,
          top: layout.box.y,
          width: layout.box.w,
          height: layout.box.h,
          boxSizing: "border-box",
          padding: LABEL_PAD,
          border: `${LABEL_BORDER}px solid ${pixel ? paint("label") : paint("accent")}`,
          borderRadius: radius,
          background: paint("bg"),
          boxShadow: boxShadow(kit, ink, 8),
          scale,
          opacity,
          fontFamily: FONTS[t.font].family,
          fontWeight: FONTS[t.font].weight,
          lineHeight: 1,
          whiteSpace: "pre",
          display: "flex",
          flexDirection: "column",
          gap: LABEL_GAP,
        }}
      >
        <div style={{ fontSize: t.size, color: paint("label") }}>
          {text.slice(0, mainChars)}
        </div>
        {sub && (
          <div style={{ fontSize: t.subSize, color: paint("accent") }}>
            {sub.slice(0, subChars)}
          </div>
        )}
      </div>
    </>
  );
};
