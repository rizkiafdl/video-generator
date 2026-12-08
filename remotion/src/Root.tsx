import { Composition, Folder } from "remotion";
import { Bitreel, InvalidStoryboard } from "./Bitreel";
import { Placeholder, placeholderSchema } from "./Placeholder";
import { PROJECTS, storyboardSchema } from "./registry/projects";
import { freshVo } from "./audio";
import { AUDIO } from "./registry/audio";
import { STYLES } from "./registry/styles";
import { buildTimeline } from "./timing";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/*
        One composition per projects/<slug>/storyboard.json. Props are data-driven
        (not inline JSX), so Studio edits are saved back to the JSON by StudioSync.
      */}
      <Folder name="projects">
        {PROJECTS.map(({ dir, result }) =>
          result.success ? (
            <Composition
              key={dir}
              id={result.data.slug}
              component={Bitreel}
              schema={storyboardSchema}
              defaultProps={result.data}
              durationInFrames={1}
              fps={30}
              width={1080}
              height={1920}
              calculateMetadata={({ props }) => {
                const sb = storyboardSchema.parse(props);
                return {
                  durationInFrames: buildTimeline(
                    sb,
                    freshVo(sb, AUDIO[sb.slug], STYLES[sb.style]),
                  ).durationInFrames,
                  fps: sb.fps,
                  width: sb.width,
                  height: sb.height,
                  defaultOutName: sb.slug,
                };
              }}
            />
          ) : (
            <Composition
              key={dir}
              id={`invalid-${dir}`}
              component={InvalidStoryboard}
              defaultProps={{
                dir,
                issues: result.error.issues.map(
                  (i) => `${i.path.join(".")}: ${i.message}`,
                ),
              }}
              durationInFrames={30}
              fps={30}
              width={1080}
              height={1920}
            />
          ),
        )}
      </Folder>

      {/* Phase 0 smoke test for headless WebGL. */}
      <Composition
        id="Placeholder"
        component={Placeholder}
        fps={30}
        durationInFrames={150}
        width={1080}
        height={1920}
        schema={placeholderSchema}
        defaultProps={{
          title: "BITREEL",
          background: "#1A1423",
          cubeColor: "#FFD84A",
          turns: 1,
        }}
      />
    </>
  );
};
