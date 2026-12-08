import { z } from "zod";
import { zPaletteKey } from "./tokens";

/**
 * Template-specific `scene.props` (SPEC §7, §8). Every field has a default so a
 * storyboard can omit it, and every field gets a Studio control.
 * Colors are palette keys, never hex, so scenes stay inside the closed palette.
 */

export const TitleHookProps = z.object({
  headline: z.string().describe("Big title text"),
  sub: z.string().default("").describe("Small line under the title"),
  background: zPaletteKey.default("bg"),
  pattern: z.enum(["grid", "stripes", "none"]).default("grid"),
  shake: z.boolean().default(true).describe("Impact shake on the first frames"),
});

export const CrossSectionProps = z.object({
  surface: zPaletteKey
    .nullable()
    .default("water")
    .describe("Band above the first layer (null = background)"),
  top: z
    .number()
    .min(0)
    .max(1)
    .default(0.42)
    .describe("Y where the first layer starts"),
  layers: z
    .array(
      z.object({
        name: z.string(),
        color: zPaletteKey,
        thickness: z.number().min(0.01).max(1),
      }),
    )
    .default([
      { name: "skin", color: "skin", thickness: 0.06 },
      { name: "fat", color: "fat", thickness: 0.12 },
      { name: "muscle", color: "muscle", thickness: 0.22 },
      { name: "bone", color: "bone", thickness: 0.18 },
    ]),
  wave: z
    .number()
    .min(0)
    .max(10)
    .default(2)
    .describe("Boundary waviness (art px)"),
  reveal: z.boolean().default(true).describe("Layers slide in at scene start"),
});

export const ZoomInProps = z.object({
  background: zPaletteKey.default("bg"),
  vignette: z.boolean().default(true),
});

export const LabelCalloutProps = z.object({
  background: zPaletteKey.default("bg"),
  rings: z
    .boolean()
    .default(true)
    .describe("Pulse a ring at each label anchor"),
});

export const Exploded2dProps = z.object({
  background: zPaletteKey.default("bg"),
  axis: z.enum(["x", "y"]).default("y"),
  spread: z
    .number()
    .min(0)
    .max(0.5)
    .default(0.14)
    .describe("Gap between parts (frame fraction)"),
  startAt: z
    .number()
    .min(0)
    .max(1)
    .default(0.2)
    .describe("Fraction of the scene before parts separate"),
  guides: z
    .boolean()
    .default(true)
    .describe("Dashed guide line through the parts"),
});

export const ParticlesProps = z.object({
  background: zPaletteKey.default("bg"),
  kind: z.enum(["cells", "bubbles", "sparks"]).default("cells"),
  count: z.number().int().min(1).max(300).default(60),
  color: zPaletteKey.default("blood"),
  direction: z.enum(["up", "down", "left", "right"]).default("right"),
  speed: z.number().min(0).max(5).default(1),
  seed: z.string().default("particles"),
});

export const OutroProps = z.object({
  headline: z.string(),
  cta: z.string().default("FOLLOW FOR MORE"),
  background: zPaletteKey.default("bg"),
});

const Vec3 = z.tuple([z.number(), z.number(), z.number()]);
const Span = z
  .tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
  .describe("Start and end, as fractions of the scene");

/** Shared by every 3D template: backdrop, light, optional headline. */
const Stage3dProps = z.object({
  background: zPaletteKey.default("bg"),
  pattern: z.enum(["grid", "stripes", "radial", "none"]).default("grid"),
  light: Vec3.default([-0.5, 0.9, 0.7]).describe(
    "Direction the key light comes from (world)",
  ),
  headline: z.string().default("").describe("Big title text (optional)"),
  sub: z.string().default("").describe("Small line under the title"),
  spin: z
    .number()
    .min(-720)
    .max(720)
    .default(0)
    .describe("Degrees the subject turns around y over the scene"),
});

export const Cutaway3dProps = Stage3dProps.extend({
  axis: z
    .enum(["x", "y", "z"])
    .default("z")
    .describe("Cut plane normal; the + side is removed"),
  cut: z
    .tuple([z.number(), z.number()])
    .default([3, 0])
    .describe("Plane offset at the start and the end of the cut"),
  cutAt: Span.default([0.1, 0.45]),
});

export const Exploded3dProps = Stage3dProps.extend({
  amount: z
    .number()
    .min(0)
    .max(2)
    .default(1)
    .describe("How far parts separate (1 = asset's full explode)"),
  explodeAt: Span.default([0.15, 0.55]),
});

export const OrbitRevealProps = Stage3dProps.extend({
  orbit: z
    .number()
    .min(-720)
    .max(720)
    .default(120)
    .describe("Degrees the camera travels around the target"),
  startAngle: z.number().min(-360).max(360).default(-35),
  radius: z.number().min(0.5).max(50).default(7),
  height: z.number().min(-20).max(20).default(1.6),
  target: Vec3.default([0, 0, 0]),
  fov: z.number().min(5).max(120).default(35),
});

/** One kind of falling body in a physicsDrop scene. */
export const BodyGroupSchema = z.object({
  shape: z.enum(["box", "ball", "cylinder"]),
  size: Vec3.default([0.5, 0.5, 0.5]).describe(
    "box: w,h,d · ball: r · cylinder: r,h",
  ),
  color: zPaletteKey.default("metal"),
  count: z.number().int().min(1).max(60).default(8),
  /** Bodies start in a box of this size above the floor, rotated at random. */
  spread: Vec3.default([2, 1.5, 1.2]),
  height: z.number().min(0).max(30).default(2.5).describe("Start height (y)"),
});

export const PhysicsDropProps = Stage3dProps.extend({
  seed: z.string().default("drop"),
  groups: z.array(BodyGroupSchema).default([
    {
      shape: "box",
      size: [0.5, 0.5, 0.5],
      color: "metal",
      count: 8,
      spread: [3, 2, 1.5],
      height: 4,
    },
  ]),
  floor: zPaletteKey
    .nullable()
    .default("creature")
    .describe("Floor color; null = invisible (bodies still land on it)"),
  tray: Vec3.nullable()
    .default(null)
    .describe("Open box on the floor: inner width, wall height, depth"),
  trayColor: zPaletteKey.default("creature"),
  gravity: z.number().min(0).max(50).default(9.81),
  bounce: z.number().min(0).max(1).default(0.3),
  delay: z
    .number()
    .min(0)
    .max(10)
    .default(0.2)
    .describe("Seconds the bodies hang before they fall"),
});

export const TEMPLATE_PROPS = {
  titleHook: TitleHookProps,
  crossSection: CrossSectionProps,
  zoomIn: ZoomInProps,
  labelCallout: LabelCalloutProps,
  exploded2d: Exploded2dProps,
  particles: ParticlesProps,
  outro: OutroProps,
  cutaway3d: Cutaway3dProps,
  exploded3d: Exploded3dProps,
  orbitReveal: OrbitRevealProps,
  physicsDrop: PhysicsDropProps,
} as const;

export type TemplateName = keyof typeof TEMPLATE_PROPS;
export const TEMPLATE_RENDERER: Record<TemplateName, "2d" | "3d"> = {
  titleHook: "2d",
  crossSection: "2d",
  zoomIn: "2d",
  labelCallout: "2d",
  exploded2d: "2d",
  particles: "2d",
  outro: "2d",
  cutaway3d: "3d",
  exploded3d: "3d",
  orbitReveal: "3d",
  physicsDrop: "3d",
};
export type Stage3dPropsType = z.infer<typeof Stage3dProps>;
