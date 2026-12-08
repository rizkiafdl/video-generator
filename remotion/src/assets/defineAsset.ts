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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyAssetDef = AssetDef<any>;

export const defineAsset = <S extends z.ZodObject>(def: AssetDef<S>) => def;
