import type { z } from "zod";
import type { ResolvedStyle } from "../style/resolve";

/**
 * Context an asset draws with. Shared assets must take every color from
 * `paint()` so they reskin per style (SPEC §6.2).
 */
export type AssetEnv = {
  /** Scene time in seconds, already slowed when the scene is slow-mo. */
  t: number;
  paint: ResolvedStyle["paint"];
  tokens: ResolvedStyle["tokens"];
};

/**
 * A 2D asset. `draw` renders it centred on (0, 0) in reference pixels
 * (the frame is 270 reference pixels wide). It must be a pure function of
 * (props, env) — no Math.random, no accumulated state (SPEC §4).
 */
export type AssetDef<S extends z.ZodObject> = {
  name: string;
  kind: "2d";
  schema: S;
  draw: (
    ctx: CanvasRenderingContext2D,
    props: z.infer<S>,
    env: AssetEnv,
  ) => void;
};

/** Context a 3D asset renders with (inside <ThreeStage>). */
export type Asset3dEnv = {
  /** Scene time in seconds, already slowed when the scene is slow-mo. */
  t: number;
  /** 0 = assembled, 1 = fully exploded (set by the exploded3d template). */
  explode: number;
};

/**
 * A 3D asset: an R3F component built from <Solid> parts (palette keys only),
 * at the origin in its own units (about 1 unit = 10 cm of the real thing is a
 * good scale; the default camera frames ~4 units). It must be a pure function
 * of (props, env): no useFrame, no clocks, no accumulated state (SPEC §4).
 */
export type Asset3dDef<S extends z.ZodObject> = {
  name: string;
  kind: "3d";
  schema: S;
  Component: React.FC<{ p: z.infer<S>; env: Asset3dEnv }>;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyAsset2d = AssetDef<any>;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyAsset3d = Asset3dDef<any>;
export type AnyAssetDef = AnyAsset2d | AnyAsset3d;

export const defineAsset = <S extends z.ZodObject>(def: AssetDef<S>) => def;
export const defineAsset3d = <S extends z.ZodObject>(def: Asset3dDef<S>) => def;
