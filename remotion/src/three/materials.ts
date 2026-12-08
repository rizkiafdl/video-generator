import {
  DoubleSide,
  BackSide,
  Plane,
  ShaderMaterial,
  Vector2,
  Vector3,
} from "three";
import type { PaletteKey } from "../schema/tokens";
import { PALETTE_KEYS } from "../schema/tokens";
import { parseColor, type ResolvedStyle } from "../style/resolve";

/**
 * Pixel look for 3D (SPEC §8 `postfx3d`), done in the materials instead of a
 * post-processing pass: every fragment writes an exact closed-palette color,
 * so nothing needs to be snapped afterwards and no composer state is involved.
 *
 * - RampMaterial, `postfx3d.toon` (pixel styles): toon bands. Lambert light
 *   picks a step of the key's shading ramp (`paint(key, -1..+1)`); band edges
 *   are Bayer-dithered like the 2D gradients.
 *   Without toon (smooth styles): the light blends continuously along the
 *   same ramp, plus a soft specular highlight and rim (not palette-exact).
 *   Back faces (seen through a cutaway) use the darkest step.
 * - Hull: the style outline, drawn as an inverted hull pushed out by a fixed
 *   number of screen pixels, so it is 1 art pixel wide at any distance.
 *
 * Colors go in as raw sRGB numbers (not THREE.Color, which would convert them
 * to linear) and the canvas output is linear/untouched, so hex in = hex out.
 */

const rgb01 = (hex: string) => {
  const [r, g, b] = parseColor(hex);
  return new Vector3(r / 255, g / 255, b / 255);
};

const BAYER = /* glsl */ `
float bayer4(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return m[y * 4 + x] / 16.0;
}`;

const RAMP_VERT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_vertex>
varying vec3 vNormalW;
varying vec3 vWorldPos;
void main() {
  #include <begin_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  vNormalW = normalize(mat3(modelMatrix) * normal);
  vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
}`;

const RAMP_FRAG = /* glsl */ `
#include <common>
#include <clipping_planes_pars_fragment>
uniform vec3 uRamp[STEPS];
uniform vec3 uLight;
uniform float uDither;
uniform float uToon;
varying vec3 vNormalW;
varying vec3 vWorldPos;
${BAYER}
void main() {
  #include <clipping_planes_fragment>
  if (!gl_FrontFacing) {
    gl_FragColor = vec4(uRamp[0], 1.0);
    return;
  }
  vec3 n = normalize(vNormalW);
  float lambert = max(dot(n, uLight), 0.0);
  float i = 0.3 + 0.7 * lambert;
  if (uToon < 0.5) {
    float f = clamp(i, 0.0, 1.0) * float(STEPS - 1);
    int lo = int(floor(f));
    int hi = min(lo + 1, STEPS - 1);
    vec3 c = mix(uRamp[lo], uRamp[hi], fract(f));
    vec3 v = normalize(cameraPosition - vWorldPos);
    float spec = pow(max(dot(n, normalize(uLight + v)), 0.0), 40.0) * 0.35;
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.12;
    gl_FragColor = vec4(c + (1.0 - c) * (spec + rim), 1.0);
    return;
  }
  i += (bayer4(gl_FragCoord.xy) - 0.5) * 0.14 * uDither;
  int idx = int(clamp(floor(i * float(STEPS)), 0.0, float(STEPS - 1)));
  gl_FragColor = vec4(uRamp[idx], 1.0);
}`;

const HULL_VERT = /* glsl */ `
#include <common>
#include <clipping_planes_pars_vertex>
uniform float uPx;
uniform vec2 uRes;
void main() {
  #include <begin_vertex>
  #include <project_vertex>
  #include <clipping_planes_vertex>
  vec4 n = projectionMatrix * vec4(normalMatrix * normal, 0.0);
  vec2 dir = n.xy;
  float len = length(dir);
  dir = len > 1e-5 ? dir / len : vec2(0.0);
  gl_Position.xy += dir * uPx * 2.0 / uRes * gl_Position.w;
}`;

const HULL_FRAG = /* glsl */ `
#include <common>
#include <clipping_planes_pars_fragment>
uniform vec3 uColor;
void main() {
  #include <clipping_planes_fragment>
  gl_FragColor = vec4(uColor, 1.0);
}`;

export type StageMaterials = {
  fill: Record<PaletteKey, ShaderMaterial>;
  hull: ShaderMaterial;
  /** Same look, never clipped: inner parts stay whole while a cutaway opens the shell. */
  whole: { fill: Record<PaletteKey, ShaderMaterial>; hull: ShaderMaterial };
  /** Shared by every material. Index 0 = the cutaway plane. */
  planes: Plane[];
  /** Updates light, cut plane and resolution (pure: set from the frame). */
  update: (opts: {
    light: Vector3;
    cut: { normal: Vector3; offset: number } | null;
    res: Vector2;
  }) => void;
};

/** One material per palette key + the outline hull, for one style. */
export const makeStageMaterials = (style: ResolvedStyle): StageMaterials => {
  const { tokens, ramps } = style;
  const steps = tokens.shading.steps;
  const planes = [new Plane(new Vector3(0, 0, -1), 1e6)];
  const light = { value: new Vector3(0, 1, 0) };
  const res = { value: new Vector2(270, 480) };
  const makeFill = (clip: Plane[]) =>
    Object.fromEntries(
      PALETTE_KEYS.map((key) => [
        key,
        new ShaderMaterial({
          defines: { STEPS: steps, BASE: Math.floor(steps / 2) },
          uniforms: {
            uRamp: { value: ramps[key].map(rgb01) },
            uLight: light,
            uDither: { value: tokens.shading.dither ? 1 : 0 },
            uToon: { value: tokens.postfx3d.toon ? 1 : 0 },
          },
          vertexShader: RAMP_VERT,
          fragmentShader: RAMP_FRAG,
          side: DoubleSide,
          clipping: clip.length > 0,
          clippingPlanes: clip,
        }),
      ]),
    ) as Record<PaletteKey, ShaderMaterial>;
  const makeHull = (clip: Plane[]) =>
    new ShaderMaterial({
      uniforms: {
        uColor: { value: rgb01(tokens.outline.color) },
        uPx: { value: tokens.outline.width },
        uRes: res,
      },
      vertexShader: HULL_VERT,
      fragmentShader: HULL_FRAG,
      side: BackSide,
      clipping: clip.length > 0,
      clippingPlanes: clip,
    });
  const fill = makeFill(planes);
  const hull = makeHull(planes);
  const whole = { fill: makeFill([]), hull: makeHull([]) };
  return {
    fill,
    hull,
    whole,
    planes,
    update: ({ light: l, cut, res: r }) => {
      light.value.copy(l).normalize();
      res.value.copy(r);
      // Plane keeps points where normal·p + constant ≥ 0: remove the + side
      // of the axis beyond `offset`. No cut = plane far away.
      if (cut) planes[0].set(cut.normal.clone().negate(), cut.offset);
      else planes[0].set(new Vector3(0, 0, -1), 1e6);
    },
  };
};
