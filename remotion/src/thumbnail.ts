import type { Storyboard } from "./schema/storyboard";
import type { Timeline } from "./timing";

/**
 * Absolute frame of the thumbnail: `thumbnail.at` (0–1) into scene
 * `thumbnail.scene` ("" = the first scene).
 */
export const thumbnailFrame = (
  sb: Pick<Storyboard, "scenes" | "thumbnail">,
  timeline: Timeline,
) => {
  const i = Math.max(
    0,
    sb.scenes.findIndex((s) => s.id === sb.thumbnail.scene),
  );
  const t = timeline.scenes[i];
  return (
    t.from +
    Math.min(
      t.durationInFrames - 1,
      Math.floor(t.durationInFrames * sb.thumbnail.at),
    )
  );
};
