import { z } from "zod";
import { defineAsset3d } from "../../../remotion/src/assets/defineAsset";
import { zPaletteKey } from "../../../remotion/src/schema/tokens";
import { cyl, gear, ringGear } from "../../../remotion/src/three/geometry";
import { Solid } from "../../../remotion/src/three/ThreeStage";

/** Tooth counts: ring = sun + 2 × planet; (sun + ring) / 3 is whole, so 3 planets fit evenly. */
export const SUN_TEETH = 12;
export const PLANET_TEETH = 18;
export const RING_TEETH = SUN_TEETH + 2 * PLANET_TEETH;
const MODULE = 0.055;
export const R_SUN = (MODULE * SUN_TEETH) / 2;
export const R_PLANET = (MODULE * PLANET_TEETH) / 2;
export const R_RING = (MODULE * RING_TEETH) / 2;
const R_OUT = R_RING + 0.18;
const DEPTH = 0.26;
const TWO_PI = Math.PI * 2;
/** Carrier turns this much slower than the sun (ring held still). */
export const REDUCTION = (SUN_TEETH + RING_TEETH) / SUN_TEETH;

/**
 * Gear angles at sun angle `sun` (radians). Ring fixed, sun = input, carrier =
 * output: carrier = sun / REDUCTION. Each planet's spin is solved from the
 * tooth phase at its contact with the sun, so teeth mesh at every frame
 * (pure function of the angle, no accumulated state).
 * Tooth tips of `gear()` sit at (k + 0.375) × pitch angle, gaps at (k + 0.875).
 */
export const planetaryAngles = (sun: number) => {
  const aS = TWO_PI / SUN_TEETH;
  const aP = TWO_PI / PLANET_TEETH;
  const aR = TWO_PI / RING_TEETH;
  const carrier = sun / REDUCTION;
  const planetAt = (phi: number, sunAngle: number) => {
    const s = (phi - sunAngle) / aS - 0.375;
    return phi + Math.PI - aP * (0.875 - s);
  };
  const planets = [0, 1, 2].map((i) => {
    const phi = carrier + (i * TWO_PI) / 3;
    return { phi, spin: planetAt(phi, sun) };
  });
  // Ring offset (constant: the ring is held still) so planet 0 meshes with it at sun = 0.
  const p0 = planetAt(0, 0);
  const qp = -p0 / aP - 0.375;
  const ring = -aR * (qp + 0.5 + 0.625);
  return { carrier, planets, ring };
};

/**
 * Planetary (epicyclic) gearset, axis = z, facing +z, centred. The sun gear
 * turns at `speed` rev/s; the planets roll around it inside the fixed ring and
 * drag the carrier round REDUCTION× slower.
 * Explode (along z): sun +1.2, planets +0.6, carrier −0.9 (× env.explode).
 * Label anchors (local units): sun [0, 0, 0.2] explode [0, 0, 1.2];
 * planet top [0, 0.4, 0.2] explode [0, 0, 0.6]; ring [0, 1.45, 0];
 * carrier [0.5, -0.5, -0.25] explode [0, 0, -0.9].
 */
export default defineAsset3d({
  name: "Planetary",
  kind: "3d",
  schema: z.object({
    speed: z
      .number()
      .min(-4)
      .max(4)
      .default(0.6)
      .describe("Sun gear turns per second"),
    sunColor: zPaletteKey.default("accent"),
    planetColor: zPaletteKey.default("fat"),
    ringColor: zPaletteKey.default("metal"),
    carrierColor: zPaletteKey.default("muscle"),
    ring: z.boolean().default(true),
    carrier: z.boolean().default(true),
    shaft: z.boolean().default(true).describe("Input shaft through the sun"),
  }),
  Component: ({ p, env }) => {
    const sun = env.t * p.speed * TWO_PI;
    const a = planetaryAngles(sun);
    const e = env.explode;
    const orbit = R_SUN + R_PLANET;
    return (
      <group>
        <group position={[0, 0, 1.2 * e]} rotation={[0, 0, sun]}>
          <Solid
            geometry={gear(SUN_TEETH, R_SUN, DEPTH, MODULE * 2.2, 0.06)}
            color={p.sunColor}
          />
          {p.shaft && (
            <Solid
              geometry={cyl(0.06, 0.06, 0.9, 10)}
              color="metal"
              rotation={[Math.PI / 2, 0, 0]}
              position={[0, 0, 0.3]}
            />
          )}
        </group>
        {a.planets.map((pl, i) => (
          <group
            key={i}
            position={[
              Math.cos(pl.phi) * orbit,
              Math.sin(pl.phi) * orbit,
              0.6 * e,
            ]}
            rotation={[0, 0, pl.spin]}
          >
            <Solid
              geometry={gear(PLANET_TEETH, R_PLANET, DEPTH, MODULE * 2.2, 0.07)}
              color={p.planetColor}
            />
          </group>
        ))}
        {p.ring && (
          <group rotation={[0, 0, a.ring]}>
            <Solid
              geometry={ringGear(
                RING_TEETH,
                R_OUT,
                R_RING,
                DEPTH * 1.2,
                MODULE * 2.2,
              )}
              color={p.ringColor}
            />
          </group>
        )}
        {p.carrier && (
          <group
            position={[0, 0, -DEPTH / 2 - 0.08 - 0.9 * e]}
            rotation={[0, 0, a.carrier]}
          >
            <Solid
              geometry={cyl(orbit + 0.12, orbit + 0.12, 0.1, 24)}
              color={p.carrierColor}
              rotation={[Math.PI / 2, 0, 0]}
            />
            {[0, 1, 2].map((i) => {
              const phi = (i * TWO_PI) / 3;
              return (
                <Solid
                  key={i}
                  geometry={cyl(0.06, 0.06, 0.4, 8)}
                  color="metal"
                  rotation={[Math.PI / 2, 0, 0]}
                  position={[Math.cos(phi) * orbit, Math.sin(phi) * orbit, 0.2]}
                />
              );
            })}
            <Solid
              geometry={cyl(0.1, 0.1, 0.6, 10)}
              color="metal"
              rotation={[Math.PI / 2, 0, 0]}
              position={[0, 0, -0.3]}
            />
          </group>
        )}
      </group>
    );
  },
});
