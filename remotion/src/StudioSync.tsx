import { getRemotionEnvironment } from "remotion";
import { writeStaticFile } from "@remotion/studio";
import { useEffect } from "react";
import { storyboardSchema } from "./registry/projects";

const DEBOUNCE_MS = 500;

/**
 * Studio → storyboard.json save-back. When props edited in the Studio panel
 * differ from the file, writes them to projects/<slug>/storyboard.json
 * (projects/ is the public dir). Both sides are normalized through the schema,
 * so key order or omitted defaults never cause a write loop. Never runs
 * during rendering.
 */
export const StudioSync: React.FC<{ props: unknown; saved: unknown }> = ({
  props,
  saved,
}) => {
  const env = getRemotionEnvironment();
  const active = env.isStudio && !env.isRendering && !env.isReadOnlyStudio;

  useEffect(() => {
    if (!active) return;
    const edited = storyboardSchema.safeParse(props);
    const onDisk = storyboardSchema.safeParse(saved);
    if (!edited.success) return; // mid-edit invalid state: wait
    const next = JSON.stringify(edited.data, null, 2) + "\n";
    if (onDisk.success && JSON.stringify(onDisk.data, null, 2) + "\n" === next)
      return;
    const timer = setTimeout(() => {
      writeStaticFile({
        filePath: `${edited.data.slug}/storyboard.json`,
        contents: next,
      }).catch((err) =>
        console.warn("[bitreel] could not save storyboard.json", err),
      );
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [active, props, saved]);

  return null;
};
