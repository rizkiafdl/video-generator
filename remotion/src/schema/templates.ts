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

export const TEMPLATE_PROPS = {
  titleHook: TitleHookProps,
  crossSection: CrossSectionProps,
  zoomIn: ZoomInProps,
  labelCallout: LabelCalloutProps,
  exploded2d: Exploded2dProps,
  particles: ParticlesProps,
  outro: OutroProps,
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
};
