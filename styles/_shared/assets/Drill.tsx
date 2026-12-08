import { z } from "zod";
import { defineAsset3d } from "../../../remotion/src/assets/defineAsset";
import { zPaletteKey } from "../../../remotion/src/schema/tokens";
import { box, cyl, pipe, slab } from "../../../remotion/src/three/geometry";
import { Solid, Whole } from "../../../remotion/src/three/ThreeStage";
import Planetary, { REDUCTION } from "./Planetary";

const TWO_PI = Math.PI * 2;
/** Barrel axis height and radius. The chuck points to +x. */
const AXIS_Y = 0.85;
const R_BARREL = 0.46;
/** Axis-x cylinder: rotate a y-axis cylinder onto x. */
const ON_X: [number, number, number] = [0, 0, -Math.PI / 2];

/**
 * Cordless drill, side view (chuck → +x), about 3 units long, centred.
 * Shell parts (housing, handle, battery case) are clipped by a cutaway; the
 * inside (motor, gearbox, clutch spring, cells) stays whole, so `cutaway3d`
 * opens the shell and shows the parts in place.
 * Power path: battery (5 cells) → trigger → motor → planetary gearbox → clutch → chuck.
 * The motor turns at `speed`; the chuck turns REDUCTION× slower.
 * Explode: chuck +x 0.9, clutch +x 0.6, gearbox +x 0.3, motor −x 0.3,
 * battery −y 0.5, housing −z 1.4 (× env.explode).
 * Label anchors (local): motor [-0.85, 0.85, 0.3]; gearbox [0.05, 0.85, 0.3];
 * clutch [0.6, 0.85, 0.45]; chuck [1.05, 0.85, 0.2]; trigger [-0.15, 0.25, 0.15];
 * speed switch [-0.5, 1.33, 0]; battery [-0.45, -1.1, 0.42]; cells [-0.45, -1.1, 0.1].
 */
export default defineAsset3d({
  name: "Drill",
  kind: "3d",
  schema: z.object({
    speed: z
      .number()
      .min(-6)
      .max(6)
      .default(2)
      .describe("Motor turns per second (visual)"),
    housingColor: zPaletteKey.default("water"),
    gripColor: zPaletteKey.default("creature"),
    batteryColor: zPaletteKey.default("creature"),
    cellColor: zPaletteKey.default("skin"),
    bit: z.boolean().default(true),
    gears: z
      .boolean()
      .default(true)
      .describe("Planetary gears inside the gearbox"),
  }),
  Component: ({ p, env }) => {
    const motor = env.t * p.speed * TWO_PI;
    const chuck = motor / REDUCTION;
    const e = env.explode;
    return (
      <group>
        {/* housing shell: barrel, rear cap, handle */}
        <group position={[0, 0, -1.4 * e]}>
          <Solid
            geometry={pipe(R_BARREL, R_BARREL - 0.06, 1.75, 24)}
            color={p.housingColor}
            rotation={ON_X}
            position={[-0.35, AXIS_Y, 0]}
          />
          <Solid
            geometry={cyl(R_BARREL, R_BARREL - 0.1, 0.12, 24)}
            color={p.housingColor}
            rotation={ON_X}
            position={[-1.28, AXIS_Y, 0]}
          />
          <Solid
            geometry={slab(0.62, 1.45, 0.2, 0.56)}
            color={p.gripColor}
            position={[-0.42, -0.1, 0]}
            rotation={[0, 0, 0.14]}
          />
          {/* speed switch on top */}
          <Solid
            geometry={box(0.24, 0.08, 0.16)}
            color="accent"
            position={[-0.5, AXIS_Y + R_BARREL + 0.02, 0]}
          />
        </group>
        {/* trigger */}
        <Solid
          geometry={box(0.14, 0.32, 0.22)}
          color="bone"
          position={[-0.08, 0.22, 0]}
          rotation={[0, 0, 0.14]}
        />
        {/* motor */}
        <group position={[-0.85 - 0.3 * e, AXIS_Y, 0]}>
          <Solid
            geometry={cyl(0.34, 0.34, 0.7, 20)}
            color="metal"
            rotation={ON_X}
            cut={false}
          />
          <group rotation={[motor, 0, 0]}>
            <Solid
              geometry={box(0.12, 0.5, 0.5)}
              color="skin"
              position={[-0.38, 0, 0]}
              cut={false}
            />
          </group>
        </group>
        {/* gearbox: ring case + planetary set, axis x */}
        <group position={[0.05 + 0.3 * e, AXIS_Y, 0]}>
          <Solid
            geometry={pipe(0.4, 0.34, 0.5, 24)}
            color="metal"
            rotation={ON_X}
            outline={false}
          />
          {p.gears && (
            <group rotation={[0, Math.PI / 2, 0]} scale={0.22}>
              <Whole>
                <Planetary.Component
                  p={Planetary.schema.parse({
                    speed: p.speed,
                    ring: false,
                    shaft: false,
                    carrierColor: "metal",
                  })}
                  env={{ t: env.t, explode: 0 }}
                />
              </Whole>
            </group>
          )}
        </group>
        {/* clutch collar (numbered torque ring) */}
        <group position={[0.6 + 0.6 * e, AXIS_Y, 0]}>
          <Solid
            geometry={pipe(R_BARREL + 0.04, 0.3, 0.26, 24)}
            color={p.gripColor}
            rotation={ON_X}
          />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * TWO_PI;
            return (
              <Solid
                key={i}
                geometry={box(0.2, 0.05, 0.05)}
                color="accent"
                position={[
                  0,
                  Math.sin(a) * (R_BARREL + 0.06),
                  Math.cos(a) * (R_BARREL + 0.06),
                ]}
                outline={false}
              />
            );
          })}
        </group>
        {/* chuck + bit (kept whole in a cutaway) */}
        <Whole>
          <group position={[1.0 + 0.9 * e, AXIS_Y, 0]} rotation={[chuck, 0, 0]}>
            <Solid
              geometry={cyl(0.3, 0.2, 0.46, 12)}
              color="metal"
              rotation={ON_X}
            />
            {p.bit && (
              <Solid
                geometry={cyl(0.05, 0.03, 0.75, 8)}
                color="bone"
                rotation={ON_X}
                position={[0.58, 0, 0]}
              />
            )}
          </group>
        </Whole>
        {/* battery pack with five cells in a row */}
        <group position={[-0.45, -1.1 - 0.5 * e, 0]}>
          <Solid geometry={box(1.25, 0.5, 0.78)} color={p.batteryColor} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Solid
              key={i}
              geometry={cyl(0.1, 0.1, 0.62, 12)}
              color={p.cellColor}
              rotation={[Math.PI / 2, 0, 0]}
              position={[(i - 2) * 0.23, 0, 0]}
              cut={false}
            />
          ))}
        </group>
      </group>
    );
  },
});
