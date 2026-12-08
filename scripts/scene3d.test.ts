import assert from "node:assert/strict";
import { test } from "node:test";
import { PhysicsDropProps } from "../remotion/src/schema/templates";
import { projectPoint, type CamPose } from "../remotion/src/three/camera3d";
import {
  BAKE_VERSION,
  bakeStatus,
  bodyAt,
  hashSpec,
  initialBodies,
  physicsSpec,
  staticBoxes,
  type Bake,
  type BodySpec,
} from "../remotion/src/three/adapters/physics";
import {
  PLANET_TEETH,
  planetaryAngles,
  REDUCTION,
  RING_TEETH,
  SUN_TEETH,
} from "../styles/_shared/assets/Planetary";

const TWO_PI = Math.PI * 2;
const frac = (x: number) => x - Math.floor(x);
const near = (a: number, b: number, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("planetaryAngles: carrier turns REDUCTION× slower, planets 120° apart", () => {
  assert.equal(REDUCTION, 5);
  const a = planetaryAngles(TWO_PI * REDUCTION);
  near(a.carrier, TWO_PI);
  for (const [i, pl] of a.planets.entries())
    near(pl.phi - a.planets[0].phi, (i * TWO_PI) / 3);
  // The ring is held still.
  near(planetaryAngles(3.7).ring, planetaryAngles(0).ring);
});

test("planetaryAngles: teeth stay in mesh with the sun and the ring at every angle", () => {
  const aS = TWO_PI / SUN_TEETH;
  const aP = TWO_PI / PLANET_TEETH;
  const aR = TWO_PI / RING_TEETH;
  // Tooth phase seen from the contact point: constant ⇔ no slipping.
  const phases = (sun: number) => {
    const a = planetaryAngles(sun);
    return a.planets.map((pl) => ({
      sun: frac((pl.phi + Math.PI - pl.spin) / aP + (pl.phi - sun) / aS),
      ring: frac((pl.phi - pl.spin) / aP - (pl.phi - a.ring) / aR),
    }));
  };
  const ref = phases(0);
  for (const sun of [0.37, 1.9, 7.5, -3.2, 40]) {
    for (const [i, ph] of phases(sun).entries()) {
      near(ph.sun, ref[i].sun, 1e-6);
      near(ph.ring, ref[i].ring, 1e-6);
    }
  }
});

const props = PhysicsDropProps.parse({
  groups: [{ shape: "ball", count: 3 }],
  tray: [2, 0.5, 1.5],
});

test("initialBodies: seeded, same result on every call", () => {
  assert.deepEqual(initialBodies(props), initialBodies(props));
  assert.equal(initialBodies(props).length, 3);
  const other = initialBodies({ ...props, seed: "other" });
  assert.notDeepEqual(other[0].position, initialBodies(props)[0].position);
});

test("bakeStatus / hashSpec: missing, fresh, stale", () => {
  const hash = hashSpec(physicsSpec(props, 30));
  const bake: Bake = {
    version: BAKE_VERSION,
    sceneId: "s",
    fps: 30,
    hash,
    frames: 1,
    bodies: 0,
    data: [],
  };
  assert.equal(bakeStatus(null, props, 30), "missing");
  assert.equal(bakeStatus(bake, props, 30), "fresh");
  assert.equal(bakeStatus(bake, { ...props, gravity: 3 }, 30), "stale");
  assert.equal(bakeStatus(bake, props, 60), "stale");
  // Floor color is not a simulation input.
  assert.equal(bakeStatus(bake, { ...props, floor: null }, 30), "fresh");
});

test("bodyAt: blends frames, clamps past the end, keeps the short arc", () => {
  const start: BodySpec = initialBodies(props)[0];
  const s = Math.SQRT1_2;
  const bake: Bake = {
    version: BAKE_VERSION,
    sceneId: "s",
    fps: 30,
    hash: "",
    frames: 3,
    bodies: 1,
    // frame 0: identity; frame 1: 90° about z; frame 2: same rotation, negated quaternion.
    data: [0, 0, 0, 0, 0, 0, 1, 2, 4, 0, 0, 0, s, s, 2, 4, 0, 0, 0, -s, -s],
  };
  const mid = bodyAt(bake, start, 0, 0.5);
  assert.deepEqual(mid.position, [1, 2, 0]);
  near(Math.hypot(...mid.quaternion), 1);
  // Half way to 90° = 45° about z.
  near(mid.quaternion[2], Math.sin(Math.PI / 8), 1e-9);
  // q and −q are the same rotation: no spin through 180° between frames 1 and 2.
  const flip = bodyAt(bake, start, 0, 1.5);
  near(Math.abs(flip.quaternion[2]), s);
  near(Math.abs(flip.quaternion[3]), s);
  assert.deepEqual(bodyAt(bake, start, 0, 99), bodyAt(bake, start, 0, 2));
  assert.deepEqual(bodyAt(null, start, 0, 10).position, start.position);
});

test("staticBoxes: floor first, then tray floor + 4 walls", () => {
  const boxes = staticBoxes(props);
  assert.equal(boxes.length, 6);
  assert.ok(boxes[0].center[1] < 0, "floor top sits at y = 0");
  assert.equal(staticBoxes({ ...props, tray: null }).length, 1);
});

test("projectPoint: centre, up, behind the camera", () => {
  const pose: CamPose = { position: [0, 0, 10], target: [0, 0, 0], fov: 40 };
  const c = projectPoint(pose, 9 / 16, [0, 0, 0]);
  assert.ok(c);
  near(c[0], 0.5);
  near(c[1], 0.5);
  const up = projectPoint(pose, 9 / 16, [0, 1, 0]);
  assert.ok(up && up[1] < 0.5);
  assert.equal(projectPoint(pose, 9 / 16, [0, 0, 20]), null);
});
