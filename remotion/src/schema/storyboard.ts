import { zTextarea } from "@remotion/zod-types";
import { z } from "zod";
import { TEMPLATE_PROPS, type TemplateName } from "./templates";
import { TokensOverrideSchema } from "./tokens";

/** Reference to a manifest asset placed in a scene (SPEC §6.2). */
export const AssetPlacementSchema = z.object({
  name: z.string().describe("Asset name from assets/manifest.json"),
  x: z.number().min(-0.5).max(1.5).default(0.5),
  y: z.number().min(-0.5).max(1.5).default(0.5),
  scale: z.number().min(0.1).max(10).default(1),
  rotate: z.number().min(-360).max(360).default(0).describe("Degrees"),
  flip: z.boolean().default(false),
  /** Asset-specific props, validated against the asset's own schema by `npm run validate`. */
  props: z
    .record(z.string(), z.union([z.number(), z.string(), z.boolean()]))
    .default({}),
});
export type AssetPlacement = z.infer<typeof AssetPlacementSchema>;

export const LabelSchema = z.object({
  text: z.string(),
  sub: z.string().default(""),
  /** Point on the subject, in frame fractions before the camera move. */
  anchor: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]),
  /** 0-based index into the scene's narration words. */
  atWord: z.number().int().min(0),
  side: z.enum(["auto", "left", "right"]).default("auto"),
  dy: z
    .number()
    .min(-0.5)
    .max(0.5)
    .default(-0.08)
    .describe("Box offset from anchor (frame fraction)"),
});
export type Label = z.infer<typeof LabelSchema>;

const CameraSchema = z.object({
  mode: z.enum(["auto", "theatre"]),
  zoom: z.tuple([z.number().min(0.5).max(10), z.number().min(0.5).max(10)]),
  focus: z
    .tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
    .default([0.5, 0.5]),
  slowmo: z.boolean(),
});

const SceneBase = z.object({
  id: z.string().regex(/^[a-z0-9_-]+$/i),
  narration: zTextarea(),
  renderer: z.enum(["2d", "3d"]),
  visual: zTextarea().default(""),
  /** Ids of the research.md facts this scene's narration states (e.g. "F1"). */
  facts: z
    .array(z.string().regex(/^F\d+$/, 'fact ids look like "F1"'))
    .default([])
    .describe("research.md fact ids stated in this scene"),
  assets: z.array(AssetPlacementSchema).default([]),
  labels: z.array(LabelSchema).default([]),
  camera: CameraSchema.default({
    mode: "auto",
    zoom: [1, 1],
    focus: [0.5, 0.5],
    slowmo: false,
  }),
  physics: z.object({ bake: z.string() }).nullable().default(null),
  /** Retro SFX, each landing on narration word `atWord` (the style's `sfx.flavor` is added to the prompt). */
  sfx: z
    .array(
      z.object({
        prompt: z.string(),
        atWord: z.number().int().min(0),
        volume: z.number().min(0).max(2).default(1),
      }),
    )
    .default([]),
  styleOverride: TokensOverrideSchema.nullable().default(null),
});

const variant = <N extends TemplateName, P extends z.ZodType>(
  template: N,
  props: P,
) => SceneBase.extend({ template: z.literal(template), props });

// Templates whose props are all optional get a complete default object
// (zod 4 `.default()` skips parsing, so `{}` would not be filled in).
const T = TEMPLATE_PROPS;
const SceneSchema = z.discriminatedUnion("template", [
  variant("titleHook", T.titleHook),
  variant("crossSection", T.crossSection.default(T.crossSection.parse({}))),
  variant("zoomIn", T.zoomIn.default(T.zoomIn.parse({}))),
  variant("labelCallout", T.labelCallout.default(T.labelCallout.parse({}))),
  variant("exploded2d", T.exploded2d.default(T.exploded2d.parse({}))),
  variant("particles", T.particles.default(T.particles.parse({}))),
  variant("outro", T.outro),
]);
export type Scene = z.infer<typeof SceneSchema>;

/**
 * storyboard.json (SPEC §7). Built per environment because the `style` enum
 * lists the installed style packs: the bundle discovers them with
 * webpackContext, Node scripts read the styles/ folder.
 */
export const makeStoryboardSchema = (
  styleNames: readonly [string, ...string[]],
) =>
  z.object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug must be kebab-case"),
    title: z.string(),
    style: z.enum(styleNames),
    fps: z.number().int().min(1).max(120).default(30),
    width: z.number().int().min(16).default(1080),
    height: z.number().int().min(16).default(1920),
    voice: z
      .object({
        voiceId: z
          .string()
          .describe('ElevenLabs voice id ("" = style default)'),
        // ElevenLabs accepts 0.7–1.2 (eleven_multilingual_v2).
        speed: z.number().min(0.7).max(1.2),
      })
      .default({ voiceId: "", speed: 1.1 }),
    music: z
      .object({
        prompt: z.string().nullable().describe("null = style default"),
        volume: z.number().min(0).max(1),
        duck: z
          .number()
          .min(0)
          .max(1)
          .default(0.45)
          .describe("Music gain while the voice speaks (1 = no ducking)"),
      })
      .default({ prompt: null, volume: 0.18, duck: 0.45 }),
    overlays: z
      .object({
        captions: z.boolean(),
        safeArea: z
          .boolean()
          .describe("Preview only. Always off in final renders."),
      })
      .default({ captions: true, safeArea: false }),
    scenes: z.array(SceneSchema).min(1),
  });

export type StoryboardSchema = ReturnType<typeof makeStoryboardSchema>;
export type Storyboard = z.infer<StoryboardSchema>;
export type StoryboardInput = z.input<StoryboardSchema>;
