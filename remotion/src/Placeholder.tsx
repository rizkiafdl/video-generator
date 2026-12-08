import { ThreeCanvas } from "@remotion/three";
import { zColor } from "@remotion/zod-types";
import {
  AbsoluteFill,
  Easing,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { z } from "zod";

export const placeholderSchema = z.object({
  title: z.string(),
  background: zColor(),
  cubeColor: zColor(),
  turns: z.number().min(0).max(10),
});

// Rotation is a pure function of the frame (SPEC §4), so any frame renders
// identically no matter the order or concurrency.
export const Placeholder: React.FC<z.infer<typeof placeholderSchema>> = ({
  title,
  background,
  cubeColor,
  turns,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();

  const progress = frame / durationInFrames;
  const spin = progress * turns * Math.PI * 2;
  const pop = interpolate(frame, [0, 20], [0, 1], {
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.back(1.6)),
  });

  return (
    <AbsoluteFill style={{ backgroundColor: background }}>
      <ThreeCanvas
        width={width}
        height={height}
        camera={{ fov: 40, position: [0, 0, 6] }}
      >
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 5]} intensity={2} />
        <mesh rotation={[spin * 0.6, spin, 0]} scale={pop * 1.4}>
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial color={cubeColor} flatShading />
        </mesh>
      </ThreeCanvas>
      <AbsoluteFill
        style={{
          justifyContent: "flex-start",
          alignItems: "center",
          paddingTop: 260,
          color: cubeColor,
          fontFamily: "monospace",
          fontWeight: 700,
          fontSize: 96,
          letterSpacing: 8,
        }}
      >
        {title}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
