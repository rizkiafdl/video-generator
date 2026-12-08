import { useMemo } from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { freshVo } from "./audio";
import { AUDIO } from "./registry/audio";
import { PROJECTS, storyboardSchema } from "./registry/projects";
import { STYLES } from "./registry/styles";
import { ProjectContext } from "./scenes/3d/Scene3d";
import { SceneRenderer } from "./scenes/registry";
import type { StoryboardInput } from "./schema/storyboard";
import { StyleProvider } from "./style/StyleProvider";
import { buildTimeline } from "./timing";
import { Captions } from "./ui/Caption";
import { SafeArea } from "./ui/SafeArea";
import { Soundtrack } from "./Soundtrack";
import { StudioSync } from "./StudioSync";
import { StaleAudioBadge } from "./ui/StaleAudioBadge";

/** storyboard.json → video (SPEC §5 Bitreel.tsx). Props = the storyboard itself. */
export const Bitreel: React.FC<StoryboardInput> = (props) => {
  const sb = useMemo(() => storyboardSchema.parse(props), [props]);
  const audio = AUDIO[sb.slug];
  const tokens = STYLES[sb.style];
  const timeline = useMemo(
    () => buildTimeline(sb, freshVo(sb, audio, tokens)),
    [sb, audio, tokens],
  );

  return (
    <ProjectContext.Provider value={{ slug: sb.slug }}>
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
          <Soundtrack
            sb={sb}
            audio={audio}
            tokens={tokens}
            timeline={timeline}
          />
          {sb.overlays.captions && <Captions captions={timeline.captions} />}
          <StaleAudioBadge
            sb={sb}
            audio={audio}
            tokens={tokens}
            timeline={timeline}
          />
          {sb.overlays.safeArea && <SafeArea />}
          <StudioSync
            props={props}
            saved={PROJECTS.find((p) => p.dir === sb.slug)?.raw}
          />
        </AbsoluteFill>
      </StyleProvider>
    </ProjectContext.Provider>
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
