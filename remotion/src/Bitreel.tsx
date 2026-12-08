import { useMemo } from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { PROJECTS, storyboardSchema } from "./registry/projects";
import { SceneRenderer } from "./scenes/registry";
import type { StoryboardInput } from "./schema/storyboard";
import { StyleProvider } from "./style/StyleProvider";
import { buildTimeline } from "./timing";
import { Captions } from "./ui/Caption";
import { SafeArea } from "./ui/SafeArea";
import { StudioSync } from "./StudioSync";

/** storyboard.json → video (SPEC §5 Bitreel.tsx). Props = the storyboard itself. */
export const Bitreel: React.FC<StoryboardInput> = (props) => {
  const sb = useMemo(() => storyboardSchema.parse(props), [props]);
  const timeline = useMemo(() => buildTimeline(sb), [sb]);

  return (
    <StyleProvider name={sb.style}>
      <AbsoluteFill style={{ backgroundColor: "#000" }}>
        {sb.scenes.map((scene, i) => {
          const timing = timeline.scenes[i];
          return (
            <Sequence
              key={scene.id}
              name={`${scene.id} · ${scene.template}`}
              from={timing.from}
              durationInFrames={timing.durationInFrames}
            >
              <StyleProvider name={sb.style} override={scene.styleOverride}>
                <SceneRenderer scene={scene} timing={timing} />
              </StyleProvider>
            </Sequence>
          );
        })}
        {sb.overlays.captions && <Captions captions={timeline.captions} />}
        {sb.overlays.safeArea && <SafeArea />}
        <StudioSync
          props={props}
          saved={PROJECTS.find((p) => p.dir === sb.slug)?.raw}
        />
      </AbsoluteFill>
    </StyleProvider>
  );
};

/** Shown instead of a video when a storyboard.json fails validation. */
export const InvalidStoryboard: React.FC<{ dir: string; issues: string[] }> = ({
  dir,
  issues,
}) => (
  <AbsoluteFill
    style={{
      backgroundColor: "#300",
      color: "#fff",
      padding: 60,
      fontSize: 32,
      fontFamily: "monospace",
    }}
  >
    <div style={{ fontSize: 48, marginBottom: 32 }}>
      projects/{dir}/storyboard.json is invalid
    </div>
    {issues.map((issue, i) => (
      <div key={i} style={{ marginBottom: 12 }}>
        • {issue}
      </div>
    ))}
    <div style={{ marginTop: 32 }}>Run: npm run validate {dir}</div>
  </AbsoluteFill>
);
