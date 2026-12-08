import { getRemotionEnvironment, useCurrentFrame } from "remotion";
import { audioStatus } from "../audio";
import type { AudioManifest } from "../schema/audio";
import type { Storyboard } from "../schema/storyboard";
import type { Tokens } from "../schema/tokens";
import type { Timeline } from "../timing";

/**
 * Studio-only notice (never rendered): the audio does not match the storyboard,
 * e.g. after a narration edit. Scenes without fresh VO use estimated timing
 * and are silent until `npm run audio <slug>` runs again.
 */
export const StaleAudioBadge: React.FC<{
  sb: Storyboard;
  audio: AudioManifest | null | undefined;
  tokens: Tokens;
  timeline: Timeline;
}> = ({ sb, audio, tokens, timeline }) => {
  const frame = useCurrentFrame();
  const env = getRemotionEnvironment();
  if (!env.isStudio || env.isRendering) return null;

  const status = audioStatus(sb, audio, tokens);
  const scene = timeline.scenes.find(
    (s) => frame >= s.from && frame < s.from + s.durationInFrames,
  );
  const lines = [
    !status.generated && "NO AUDIO YET",
    scene &&
      status.staleVo.includes(scene.id) &&
      `VO STALE: ${scene.id} (estimated timing, silent)`,
    status.missingSfx.length > 0 && `${status.missingSfx.length} SFX MISSING`,
    status.generated && status.musicStale && "MUSIC STALE",
  ].filter(Boolean);
  if (lines.length === 0) return null;

  return (
    <div
      style={{
        position: "absolute",
        right: 16,
        top: 16,
        padding: "10px 14px",
        background: "rgba(255, 0, 255, 0.85)",
        color: "#000",
        fontFamily: "monospace",
        fontSize: 24,
        lineHeight: 1.3,
        textAlign: "right",
      }}
    >
      {lines.map((l) => (
        <div key={String(l)}>{l}</div>
      ))}
      <div>npm run audio {sb.slug}</div>
    </div>
  );
};
