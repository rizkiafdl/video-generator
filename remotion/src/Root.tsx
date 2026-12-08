import { Composition, Folder } from "remotion";
import { Bitreel, Cover, InvalidStoryboard } from "./Bitreel";
import { Placeholder, placeholderSchema } from "./Placeholder";
import { PROJECTS, storyboardSchema } from "./registry/projects";
import { freshVo } from "./audio";
import { AUDIO } from "./registry/audio";
import { STYLE_NAMES, STYLES } from "./registry/styles";
import { StyleCard, styleCardSchema } from "./StyleCard";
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

      {/* Cover image per project (`npm run thumb`). Edits save to storyboard.json `thumbnail`. */}
      <Folder name="thumbnails">
        {PROJECTS.map(({ dir, result }) =>
          result.success ? (
            // A Composition as long as the video, not a <Still>: Remotion clamps the
            // current frame to the composition length, which would freeze at frame 0.
            // Every frame shows the same cover.
            <Composition
              key={dir}
              id={`${result.data.slug}-thumb`}
              component={Cover}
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
                };
              }}
            />
          ) : null,
        )}
      </Folder>

      {/* Style test board card (`npm run styleboard <style>`). */}
      <Folder name="styles">
        <Composition
          id="style-card"
          component={StyleCard}
          schema={styleCardSchema}
          defaultProps={{ style: STYLE_NAMES[0] }}
          durationInFrames={30}
          fps={30}
          width={1080}
          height={1920}
        />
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
