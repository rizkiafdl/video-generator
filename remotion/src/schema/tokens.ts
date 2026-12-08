import { zColor } from "@remotion/zod-types";
import { z } from "zod";
import { FONT_NAMES } from "../style/fonts";

/**
 * Semantic palette keys. Every style defines all of them, so shared assets can
 * reskin by key (SPEC §6.2). The palette is closed: renders may only use these
 * colors, their shading ramps and the outline color (SPEC §6.1).
 */
export const PALETTE_KEYS = [
  "bg",
  "label",
  "accent",
  "skin",
  "fat",
  "muscle",
  "bone",
  "blood",
  "water",
  "creature",
  "metal",
] as const;
export type PaletteKey = (typeof PALETTE_KEYS)[number];
export const zPaletteKey = z.enum(PALETTE_KEYS);

const hex = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "palette colors must be #RRGGBB");

export const EASE_NAMES = [
  "linear",
  "easeInOutCubic",
  "easeOutCubic",
  "easeInOutQuad",
  "easeOutBack",
] as const;

export const TokensSchema = z.object({
  name: z.string(),
  palette: z.object(
    Object.fromEntries(PALETTE_KEYS.map((k) => [k, hex])) as Record<
      PaletteKey,
      typeof hex
    >,
  ),
  /** Output pixels per art pixel for 2D scenes. 1 = smooth vector look. */
  pixelScale: z.number().int().min(1).max(16),
  outline: z.object({
    width: z.number().int().min(0).max(4),
    color: hex,
  }),
  shading: z.object({
    steps: z.number().int().min(1).max(5),
    dither: z.boolean(),
  }),
  raster2d: z.object({ quantize: z.boolean() }).default({ quantize: true }),
  label: z.object({
    font: z.enum(FONT_NAMES),
    case: z.enum(["upper", "none"]),
    leaderLine: z.enum(["dashed", "solid", "none"]),
    lines: z.number().int().min(1).max(2),
    size: z.number().int().min(8).max(160).default(40),
    subSize: z.number().int().min(8).max(160).default(24),
  }),
  caption: z
    .object({
      font: z.enum(FONT_NAMES),
      case: z.enum(["upper", "none"]),
      size: z.number().int().min(8).max(160),
      highlight: zPaletteKey,
    })
    .default({
      font: "PressStart2P",
      case: "upper",
      size: 48,
      highlight: "accent",
    }),
  title: z
    .object({
      font: z.enum(FONT_NAMES),
      size: z.number().int().min(8).max(240),
    })
    .default({ font: "PressStart2P", size: 80 }),
  camera: z.object({
    defaultEase: z.enum(EASE_NAMES),
    maxZoom: z.number().min(1).max(10),
    /** Playback rate of scene motion when `camera.slowmo` is on. */
    slowmoRate: z.number().min(0.05).max(1).default(0.35),
  }),
  postfx3d: z.object({
    pixelate: z.number().int().min(0).max(16),
    toon: z.boolean(),
    paletteQuantize: z.boolean(),
  }),
  /**
   * Look and motion of the text UI (labels, captions, titles, tags).
   * pixel: hard offset shadows, square anchors, stepped pop-ins, typewriter.
   * clean: soft shadows, round anchors, rounded boxes (`radius` px), eased fades.
   */
  ui: z
    .object({
      kit: z.enum(["pixel", "clean"]),
      radius: z.number().int().min(0).max(64),
    })
    .default({ kit: "pixel", radius: 0 }),
  /** ElevenLabs voice used when the storyboard's `voice.voiceId` is empty. */
  voice: z.object({ defaultVoiceId: z.string().min(1) }),
  music: z.object({ defaultPrompt: z.string() }),
  sfx: z.object({ flavor: z.string() }),
});
export type Tokens = z.infer<typeof TokensSchema>;

/**
 * Per-scene `styleOverride` (SPEC §6.3): a deep-partial of the tokens.
 * Written out by hand so every field keeps a Studio control.
 */
export const TokensOverrideSchema = z.object({
  palette: z
    .object(
      Object.fromEntries(
        PALETTE_KEYS.map((k) => [k, zColor().optional()]),
      ) as Record<PaletteKey, z.ZodOptional<ReturnType<typeof zColor>>>,
    )
    .optional(),
  pixelScale: z.number().int().min(1).max(16).optional(),
  outline: z
    .object({
      width: z.number().int().min(0).max(4).optional(),
      color: zColor().optional(),
    })
    .optional(),
  shading: z
    .object({
      steps: z.number().int().min(1).max(5).optional(),
      dither: z.boolean().optional(),
    })
    .optional(),
  raster2d: z.object({ quantize: z.boolean().optional() }).optional(),
  camera: z
    .object({
      defaultEase: z.enum(EASE_NAMES).optional(),
      maxZoom: z.number().min(1).max(10).optional(),
      slowmoRate: z.number().min(0.05).max(1).optional(),
    })
    .optional(),
});
export type TokensOverride = z.infer<typeof TokensOverrideSchema>;
