import { zTextarea } from "@remotion/zod-types";
import { z } from "zod";
import { TEMPLATE_PROPS, type TemplateName } from "./templates";
import { TokensOverrideSchema } from "./tokens";

const Vec3 = z.tuple([z.number(), z.number(), z.number()]);

/** Reference to a manifest asset placed in a scene (SPEC §6.2). */
export const AssetPlacementSchema = z.object({
  name: z.string().describe("Asset name from assets/manifest.json"),
  x: z.number().min(-0.5).max(1.5).default(0.5),
  y: z.number().min(-0.5).max(1.5).default(0.5),
  scale: z.number().min(0.1).max(10).default(1),
  rotate: z.number().min(-360).max(360).default(0).describe("Degrees"),
  flip: z.boolean().default(false),
  /** 3D scenes only: position in world units (x right, y up, z towards the camera). */
  at: Vec3.default([0, 0, 0]).describe("3D position (world units)"),
  /** 3D scenes only: rotation in degrees around x, y, z. */
  turn: Vec3.default([0, 0, 0]).describe("3D rotation (degrees)"),
  /** Asset-specific props, validated against the asset's own schema by `npm run validate`. */
  props: z
    .record(z.string(), z.union([z.number(), z.string(), z.boolean()]))
    .default({}),
});
export type AssetPlacement = z.infer<typeof AssetPlacementSchema>;

export const LabelSchema = z.object({
  text: z.string(),
  sub: z.string().default(""),
  /** Point on the subject, in frame fractions before the camera move (2D; 3D labels use anchor3d). */
  anchor: z
    .tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
    .default([0.5, 0.5]),
  /** 0-based index into the scene's narration words. */
  atWord: z.number().int().min(0),
  side: z.enum(["auto", "left", "right"]).default("auto"),
  dy: z
    .number()
    .min(-0.5)
    .max(0.5)
    .default(-0.08)
    .describe("Box offset from anchor (frame fraction)"),
  /**
   * 3D scenes: the anchor is a point on asset `on`, in that asset's own units
   * (before its placement and the template's spin). It is projected through
   * the 3D camera every frame; `anchor` is then ignored.
   */
  anchor3d: Vec3.nullable().default(null),
  on: z.number().int().min(0).default(0).describe("3D: index in scene.assets"),
  /** 3D: how far the anchor moves when the asset is fully exploded (same units). */
  explode: Vec3.default([0, 0, 0]),
});
export type Label = z.infer<typeof LabelSchema>;

/**
 * 3D camera keyframe (SPEC §9 "auto"). `at` = fraction of the scene (0–1).
 * Between keys, position/target/fov ease with the style's defaultEase.
 */
export const CameraKeySchema = z.object({
  at: z.number().min(0).max(1),
  position: Vec3,
  target: Vec3.default([0, 0, 0]),
  fov: z.number().min(5).max(120).default(35),
});
export type CameraKey = z.infer<typeof CameraKeySchema>;

const CameraSchema = z.object({
  mode: z.enum(["auto", "theatre"]).default("auto"),
  /** 2D only (3D scenes move the camera in space instead). */
  zoom: z
    .tuple([z.number().min(0.5).max(10), z.number().min(0.5).max(10)])
    .default([1, 1]),
  focus: z
    .tuple([z.number().min(0).max(1), z.number().min(0).max(1)])
    .default([0.5, 0.5]),
  slowmo: z.boolean().default(false),
  /**
   * 3D only. Empty = the template's default move. In "theatre" mode these keys
   * are the starting point that Theatre.js edits.
   */
  path: z.array(CameraKeySchema).default([]),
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
    path: [],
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
  variant("cutaway3d", T.cutaway3d.default(T.cutaway3d.parse({}))),
  variant("exploded3d", T.exploded3d.default(T.exploded3d.parse({}))),
  variant("orbitReveal", T.orbitReveal.default(T.orbitReveal.parse({}))),
  variant("physicsDrop", T.physicsDrop.default(T.physicsDrop.parse({}))),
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
    /** A test board (template gallery, style board), not a video: the §12 video rules are skipped. */
    reference: z.boolean().default(false),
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
    /** Cover image (`npm run thumb`, Studio "thumbnails" folder, and `render`'s thumb.png). */
    thumbnail: z
      .object({
        scene: z
          .string()
          .describe('Scene id of the cover frame ("" = first scene)'),
        at: z
          .number()
          .min(0)
          .max(1)
          .describe("Position inside that scene (0–1)"),
        title: z.string().describe('Extra cover text on top ("" = none)'),
        y: z
          .number()
          .min(0)
          .max(1)
          .describe("Cover text centre (frame fraction)"),
      })
      .default({ scene: "", at: 0.6, title: "", y: 0.12 }),
    scenes: z.array(SceneSchema).min(1),
  });

export type StoryboardSchema = ReturnType<typeof makeStoryboardSchema>;
export type Storyboard = z.infer<StoryboardSchema>;
export type StoryboardInput = z.input<StoryboardSchema>;
