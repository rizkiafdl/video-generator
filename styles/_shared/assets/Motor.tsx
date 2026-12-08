import { z } from "zod";
import { defineAsset3d } from "../../../remotion/src/assets/defineAsset";
import { zPaletteKey } from "../../../remotion/src/schema/tokens";
import { box, cyl, pipe } from "../../../remotion/src/three/geometry";
import { Solid } from "../../../remotion/src/three/ThreeStage";

const TWO_PI = Math.PI * 2;
const COILS = 9;
const MAGNETS = 6;
const R_COIL = 0.64;
const R_ROTOR = 0.4;

/**
 * Brushless DC motor (inrunner), axis = y, centred. Outside: a steel ring
 * (stator back iron) with copper coils on its inner teeth. Inside: a rotor
 * with permanent magnets (alternating colors = N/S) on a shaft. Below: the
 * controller board that switches the coils. With `energize`, the coil phase
 * that is switched on (accent color) steps round ahead of the magnets, which
 * is the brushless idea: electronics, not brushes, switch the current.
 * Explode (along y): rotor + shaft +1.3, back iron −0.7, board −0.8 (× env.explode).
 * Label anchors (local): coils [0, 0.2, 0.64]; magnets/rotor [0, 0.75, 0.4]
 * explode [0, 1.3, 0]; board [0.6, -0.95, 0.3] explode [0, -0.8, 0];
 * shaft tip [0, 1.25, 0] explode [0, 1.3, 0].
 */
export default defineAsset3d({
  name: "Motor",
  kind: "3d",
  schema: z.object({
    speed: z
      .number()
      .min(-4)
      .max(4)
      .default(0.5)
      .describe("Rotor turns per second"),
    energize: z
      .boolean()
      .default(true)
      .describe("Light the switched-on coil phase"),
    board: z.boolean().default(true).describe("Controller board below"),
    coilColor: zPaletteKey.default("skin"),
    onColor: zPaletteKey.default("accent"),
    ironColor: zPaletteKey.default("metal"),
    magnetColors: z
      .tuple([zPaletteKey, zPaletteKey])
      .default(["muscle", "water"]),
    boardColor: zPaletteKey.default("water"),
  }),
  Component: ({ p, env }) => {
    const rotor = env.t * p.speed * TWO_PI;
    const e = env.explode;
    // Three phases; each one is on for 1/6 of a turn of the magnets' pole pitch.
    const step = Math.floor((rotor / TWO_PI) * MAGNETS) % 3;
    const phase = (step + 3) % 3;
    return (
      <group>
        {/* stator: back iron ring + coils on the teeth */}
        <Solid
          geometry={pipe(0.95, 0.82, 1.0, 28)}
          color={p.ironColor}
          position={[0, -0.7 * e, 0]}
        />
        {Array.from({ length: COILS }, (_, i) => {
          const a = (i / COILS) * TWO_PI;
          const on = p.energize && i % 3 === phase;
          return (
            <group key={i} rotation={[0, a, 0]}>
              <Solid
                geometry={box(0.12, 0.96, 0.22)}
                color={p.ironColor}
                position={[0, 0, R_COIL + 0.1]}
                outline={false}
              />
              <Solid
                geometry={box(0.26, 0.8, 0.26)}
                color={on ? p.onColor : p.coilColor}
                position={[0, 0, R_COIL]}
              />
            </group>
          );
        })}
        {/* rotor: core + magnets + shaft */}
        <group position={[0, 1.3 * e, 0]} rotation={[0, rotor, 0]}>
          <Solid
            geometry={cyl(R_ROTOR - 0.06, R_ROTOR - 0.06, 1.0, 20)}
            color={p.ironColor}
          />
          {Array.from({ length: MAGNETS }, (_, i) => (
            <group key={i} rotation={[0, (i / MAGNETS) * TWO_PI, 0]}>
              <Solid
                geometry={box(0.36, 0.92, 0.08)}
                color={p.magnetColors[i % 2]}
                position={[0, 0, R_ROTOR]}
              />
            </group>
          ))}
          <Solid geometry={cyl(0.07, 0.07, 2.5, 10)} color="metal" />
        </group>
        {/* controller board with switching chips */}
        {p.board && (
          <group position={[0, -0.95 - 0.8 * e, 0]}>
            <Solid geometry={cyl(0.95, 0.95, 0.08, 24)} color={p.boardColor} />
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * TWO_PI + 0.3;
              return (
                <Solid
                  key={i}
                  geometry={box(0.2, 0.08, 0.14)}
                  color="bg"
                  position={[Math.sin(a) * 0.62, 0.08, Math.cos(a) * 0.62]}
                  rotation={[0, a, 0]}
                />
              );
            })}
            <Solid
              geometry={box(0.34, 0.1, 0.34)}
              color="bg"
              position={[0.1, 0.09, 0.25]}
            />
          </group>
        )}
      </group>
    );
  },
});
