import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Path,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
} from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Cached primitive geometries for procedural 3D assets (SPEC §8: build from
 * primitives). Same arguments → same object, so assets can call these in
 * render without allocating every frame. Pure: no randomness.
 */
const cache = new Map<string, BufferGeometry>();
const cached = (key: string, make: () => BufferGeometry) => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
};

export const box = (w: number, h: number, d: number) =>
  cached(`box:${w}:${h}:${d}`, () => new BoxGeometry(w, h, d));

/** Cylinder along y. */
export const cyl = (rTop: number, rBottom: number, h: number, seg = 20) =>
  cached(
    `cyl:${rTop}:${rBottom}:${h}:${seg}`,
    () => new CylinderGeometry(rTop, rBottom, h, seg),
  );

export const ball = (r: number, seg = 16) =>
  cached(
    `ball:${r}:${seg}`,
    () => new SphereGeometry(r, seg, Math.ceil(seg * 0.75)),
  );

/** Torus in the xy plane (axis = z). */
export const torus = (R: number, r: number, seg = 24) =>
  cached(`torus:${R}:${r}:${seg}`, () => new TorusGeometry(R, r, 8, seg));

/** Closed tube (pipe) along y: outer radius, inner radius, height. */
export const pipe = (rOut: number, rIn: number, h: number, seg = 24) =>
  cached(`pipe:${rOut}:${rIn}:${h}:${seg}`, () => {
    const hh = h / 2;
    return new LatheGeometry(
      [
        new Vector2(rIn, -hh),
        new Vector2(rOut, -hh),
        new Vector2(rOut, hh),
        new Vector2(rIn, hh),
        new Vector2(rIn, -hh),
      ],
      seg,
    );
  });

const extrude = (shape: Shape, depth: number, curveSegments = 4) => {
  const g = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments,
  });
  g.translate(0, 0, -depth / 2);
  return g;
};

/**
 * Spur gear in the xy plane (axis = z), centred: `teeth`, pitch radius `r`,
 * tooth height `tooth`, thickness `depth`, optional axle hole.
 */
export const gear = (
  teeth: number,
  r: number,
  depth: number,
  tooth = r * 0.18,
  hole = 0,
) =>
  cached(`gear:${teeth}:${r}:${depth}:${tooth}:${hole}`, () => {
    const s = new Shape();
    const n = teeth * 4;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      // Trapezoid teeth: root, rise, tip, fall.
      const phase = i % 4;
      const rr = phase === 1 || phase === 2 ? r + tooth / 2 : r - tooth / 2;
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    if (hole > 0) {
      const h = new Path();
      h.absarc(0, 0, hole, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
    return extrude(s, depth, 8);
  });

/** Ring gear (internal teeth) in the xy plane: outer radius, pitch radius of the teeth. */
export const ringGear = (
  teeth: number,
  rOuter: number,
  rPitch: number,
  depth: number,
  tooth = rPitch * 0.08,
) =>
  cached(`ring:${teeth}:${rOuter}:${rPitch}:${depth}:${tooth}`, () => {
    const s = new Shape();
    s.absarc(0, 0, rOuter, 0, Math.PI * 2, false);
    const h = new Path();
    const n = teeth * 4;
    for (let i = 0; i <= n; i++) {
      const a = -(i / n) * Math.PI * 2;
      const phase = i % 4;
      const rr =
        phase === 1 || phase === 2 ? rPitch - tooth / 2 : rPitch + tooth / 2;
      if (i === 0) h.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else h.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    s.holes.push(h);
    return extrude(s, depth, 24);
  });

/** Rounded box (pill-ended slab) in the xy plane: width, height, corner radius, depth. */
export const slab = (w: number, h: number, radius: number, depth: number) =>
  cached(`slab:${w}:${h}:${radius}:${depth}`, () => {
    const r = Math.min(radius, w / 2, h / 2);
    const s = new Shape();
    const x = -w / 2;
    const y = -h / 2;
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y);
    s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r);
    s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h);
    s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r);
    s.quadraticCurveTo(x, y, x + r, y);
    return extrude(s, depth);
  });

const hulls = new WeakMap<BufferGeometry, BufferGeometry>();

/**
 * Geometry for the outline hull: vertices welded and normals averaged, so the
 * hull pushed along the normals has no cracks at hard edges.
 */
export const hullOf = (g: BufferGeometry) => {
  let h = hulls.get(g);
  if (!h) {
    const c = g.clone();
    for (const name of Object.keys(c.attributes))
      if (name !== "position") c.deleteAttribute(name);
    h = mergeVertices(c, 1e-4);
    h.computeVertexNormals();
    hulls.set(g, h);
  }
  return h;
};
