import { useCurrentFrame, useVideoConfig } from "remotion";
import { project, type Cam2d } from "../camera";
import type { Label as LabelData } from "../schema/storyboard";
import { useStyle } from "../style/context";
import { FONTS } from "../style/fonts";
import { LABEL_BORDER, LABEL_GAP, LABEL_PAD, layoutLabel } from "./layout";
import { applyCase } from "./textStyle";

/**
 * Retro 2-line callout (SPEC §8 labelCallout): anchor dot, leader line, boxed
 * text that types on. Appears at `appearAt` (scene-local frame of its atWord).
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

  // Stepped (not smooth) motion reads as retro. Keep in sync with labelTypeFrames().
  const scale = local < 2 ? 0.6 : local < 4 ? 1.08 : 1;
  const line = Math.min(1, local / 4);
  const mainChars = Math.min(text.length, Math.floor(local * 2) + 1);
  const subChars = Math.max(
    0,
    Math.min(sub.length, Math.floor((local - text.length / 2 - 2) * 2)),
  );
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
        style={{ position: "absolute", inset: 0 }}
      >
        {t.leaderLine !== "none" && (
          <>
            <line
              x1={ax}
              y1={ay}
              x2={lx}
              y2={ly}
              stroke={ink}
              strokeWidth={10}
              strokeDasharray={dash}
            />
            <line
              x1={ax}
              y1={ay}
              x2={lx}
              y2={ly}
              stroke={paint("label")}
              strokeWidth={4}
              strokeDasharray={dash}
            />
          </>
        )}
        <rect
          x={ax - 10}
          y={ay - 10}
          width={20}
          height={20}
          fill={paint("accent")}
          stroke={ink}
          strokeWidth={4}
        />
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
          border: `${LABEL_BORDER}px solid ${paint("label")}`,
          background: paint("bg"),
          boxShadow: `8px 8px 0 ${ink}`,
          scale,
          fontFamily: FONTS[t.font].family,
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
