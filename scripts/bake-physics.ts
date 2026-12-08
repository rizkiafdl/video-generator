/**
 * npm run bake <slug> [sceneId] [--force]
 * Bakes every physicsDrop scene of a project with Rapier (SPEC §4): the
 * simulation runs here, once, and writes projects/<slug>/physics/<sceneId>.json
 * (frames × bodies × [x, y, z, qx, qy, qz, qw]). The render only reads it by
 * frame, so any frame, in any order, shows the same pose.
 * Only missing or stale bakes are redone (the inputs hash is in the file).
 */
import RAPIER from "@dimforge/rapier3d-compat";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BAKE_VERSION,
  bakePath,
  bakeStatus,
  hashSpec,
  initialBodies,
  physicsSpec,
  staticBoxes,
  type Bake,
  type DropProps,
} from "../remotion/src/three/adapters/physics";
import {
  loadStoryboard,
  projectDir,
  projectTimeline,
  readStoryboardRaw,
  storyboardPath,
} from "./lib/project";
import { ROOT } from "./lib/remotion";
import { loadBake } from "./lib/scene3d";

const SUBSTEPS = 4;
/** Bake at least this long, plus a margin, so a longer VO later still has settled bodies. */
const MIN_SECONDS = 6;
const MARGIN_SECONDS = 1;
const round = (n: number) => Math.round(n * 1e4) / 1e4;

export const simulate = (
  p: DropProps,
  fps: number,
  frames: number,
  sceneId: string,
): Bake => {
  const world = new RAPIER.World({ x: 0, y: -p.gravity, z: 0 });
  world.timestep = 1 / (fps * SUBSTEPS);
  for (const b of staticBoxes(p)) {
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(b.size[0] / 2, b.size[1] / 2, b.size[2] / 2)
        .setTranslation(...b.center)
        .setRestitution(p.bounce)
        .setFriction(0.8),
    );
  }
  const starts = initialBodies(p);
  const bodies = starts.map((s) => {
    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(...s.position)
        .setRotation({
          x: s.quaternion[0],
          y: s.quaternion[1],
          z: s.quaternion[2],
          w: s.quaternion[3],
        }),
    );
    const desc =
      s.shape === "box"
        ? RAPIER.ColliderDesc.cuboid(
            s.size[0] / 2,
            s.size[1] / 2,
            s.size[2] / 2,
          )
        : s.shape === "ball"
          ? RAPIER.ColliderDesc.ball(s.size[0] / 2)
          : RAPIER.ColliderDesc.cylinder(s.size[1] / 2, s.size[0] / 2);
    world.createCollider(desc.setRestitution(p.bounce).setFriction(0.6), body);
    return body;
  });

  const delayFrames = Math.round(p.delay * fps);
  const data: number[] = [];
  for (let f = 0; f < frames; f++) {
    if (f > delayFrames) for (let k = 0; k < SUBSTEPS; k++) world.step();
    for (const body of bodies) {
      const t = body.translation();
      const q = body.rotation();
      data.push(round(t.x), round(t.y), round(t.z));
      data.push(round(q.x), round(q.y), round(q.z), round(q.w));
    }
  }
  world.free();
  return {
    version: BAKE_VERSION,
    sceneId,
    fps,
    hash: hashSpec(physicsSpec(p, fps)),
    frames,
    bodies: bodies.length,
    data,
  };
};

export const bakeProject = async (
  slug: string,
  opts: { sceneId?: string; force?: boolean } = {},
) => {
  await RAPIER.init();
  const sb = loadStoryboard(slug);
  const tl = projectTimeline(sb);
  const raw = readStoryboardRaw(slug) as {
    scenes: { id: string; physics?: unknown }[];
  };
  const done: string[] = [];
  let storyboardChanged = false;
  sb.scenes.forEach((scene, i) => {
    if (scene.template !== "physicsDrop") return;
    if (opts.sceneId && scene.id !== opts.sceneId) return;
    const status = bakeStatus(loadBake(slug, scene.id), scene.props, sb.fps);
    if (status === "fresh" && !opts.force) {
      console.log(`  ${scene.id}: fresh`);
      return;
    }
    const frames =
      Math.max(tl.scenes[i].durationInFrames, MIN_SECONDS * sb.fps) +
      MARGIN_SECONDS * sb.fps;
    const bake = simulate(scene.props, sb.fps, frames, scene.id);
    const rel = bakePath(scene.id);
    const file = path.join(projectDir(slug), rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(bake) + "\n");
    console.log(
      `  ${scene.id}: baked ${bake.bodies} bodies × ${frames} frames → ${path.relative(ROOT, file)}`,
    );
    done.push(scene.id);
    const rs = raw.scenes.find((s) => s.id === scene.id);
    if (rs && JSON.stringify(rs.physics) !== JSON.stringify({ bake: rel })) {
      rs.physics = { bake: rel };
      storyboardChanged = true;
    }
  });
  if (storyboardChanged)
    fs.writeFileSync(storyboardPath(slug), JSON.stringify(raw, null, 2) + "\n");
  return done;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const [slug, sceneId] = args.filter((a) => !a.startsWith("--"));
  if (!slug) {
    console.error("Usage: npm run bake <slug> [sceneId] [--force]");
    process.exit(1);
  }
  console.log(`Baking physics for ${slug}`);
  bakeProject(slug, { sceneId, force }).then(
    (done) =>
      console.log(done.length ? `✓ ${done.length} baked` : "✓ nothing to bake"),
    (err) => {
      console.error(err);
      process.exit(1);
    },
  );
}
