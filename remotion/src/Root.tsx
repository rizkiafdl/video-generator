import { Composition } from "remotion";
import { Placeholder, placeholderSchema } from "./Placeholder";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* Phase 0 smoke test. Replaced by the storyboard-driven `Bitreel` comp in Phase 1. */}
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
