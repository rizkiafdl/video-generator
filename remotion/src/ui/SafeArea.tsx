import { AbsoluteFill } from "remotion";
import { CAPTION_BAND, SAFE } from "./layout";

const pct = (v: number) => `${v * 100}%`;

/** Preview overlay: platform UI zones (red), caption band (cyan), label area (dashed). */
export const SafeArea: React.FC = () => (
  <AbsoluteFill style={{ pointerEvents: "none" }}>
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: pct(SAFE.bottom),
        bottom: 0,
        background: "rgba(255,0,60,0.35)",
      }}
    />
    <div
      style={{
        position: "absolute",
        left: pct(SAFE.right),
        right: 0,
        top: 0,
        bottom: pct(1 - SAFE.bottom),
        background: "rgba(255,0,60,0.35)",
      }}
    />
    <div
      style={{
        position: "absolute",
        left: pct(SAFE.left),
        top: pct(SAFE.bottom - CAPTION_BAND),
        width: pct(SAFE.right - SAFE.left),
        height: pct(CAPTION_BAND),
        border: "4px solid rgba(0,220,255,0.9)",
        boxSizing: "border-box",
      }}
    />
    <div
      style={{
        position: "absolute",
        left: pct(SAFE.left),
        top: pct(SAFE.top),
        width: pct(SAFE.right - SAFE.left),
        height: pct(SAFE.bottom - CAPTION_BAND - SAFE.top),
        border: "4px dashed rgba(255,255,255,0.8)",
        boxSizing: "border-box",
      }}
    />
  </AbsoluteFill>
);
