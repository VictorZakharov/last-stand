// The Amethyst Cluster (data/decor.ts): a geode broken open, its crust rough grey-brown stone sawn flat beneath, a
// band of pale agate round its broken lip, its hollow lined with a druse of small violet points, and a cluster of
// amethyst crystals grown up out of it: each a six-sided point, its faces of uneven width, its tip cut in three large
// faces and three small ones to a sharp point, leaning every way and of every size, the violet deep at its root and
// paling to a near-clear tip.
// (plain six-sided cylinders with cones on, on a turned walnut dish, read as "needs lots of work", from Kenneth's
// review of #1076)
import { Attribute, Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { blend, fbm, painted, ramp, shade, shaped, type Rgb } from '../decorCarve';
import { fineMats, part } from '../decorKit';
import type { Mats } from '../rooms';

/** the rock: its radius, how it's stretched (x, y, z), its hollow's radius and depth, and the lip's height (m) */
const ROCK = { r: 0.07, stretch: [1.3, 0.62, 1.0], hollow: 0.058, deep: 0.022, high: 0.05 } as const;
/** each crystal: its foot (x, z, as a share of the hollow's radius), its length and width (m), its lean (rad about x, z) */
const CRYSTALS: readonly (readonly [number, number, number, number, number, number])[] = [
  [0, -0.1, 0.13, 0.017, -0.05, 0.04], [0.32, 0.08, 0.098, 0.014, 0.18, -0.32], [-0.36, 0.1, 0.09, 0.0135, 0.14, 0.36],
  [0.1, -0.42, 0.084, 0.013, -0.42, -0.1], [-0.2, -0.36, 0.07, 0.012, -0.36, 0.22], [0.58, -0.18, 0.06, 0.011, -0.2, -0.7],
  [-0.62, -0.12, 0.056, 0.0105, -0.12, 0.72], [0.36, 0.48, 0.05, 0.0095, 0.62, -0.28], [-0.4, 0.5, 0.046, 0.009, 0.6, 0.34],
  [0.1, 0.32, 0.064, 0.011, 0.34, 0.06], [-0.08, 0.6, 0.036, 0.008, 0.8, -0.1], [0.74, 0.2, 0.034, 0.0075, 0.3, -0.84],
  [-0.76, 0.24, 0.03, 0.007, 0.3, 1.02], [0.22, -0.7, 0.04, 0.008, -0.8, -0.3], [-0.5, -0.56, 0.036, 0.0075, -0.7, 0.5],
];
/** the druse: how many small points line the hollow */
const DRUSE = 60;

/** the violet at a crystal's root, its middle and its tip; the crust's and the agate's (linear) */
const ROOT: Rgb = [0.06, 0.008, 0.12];
const MIDDLE: Rgb = [0.17, 0.03, 0.36];
const TIP: Rgb = [0.52, 0.36, 0.72];
const CRUST: Rgb = [0.035, 0.028, 0.022];
const AGATE: Rgb = [0.34, 0.32, 0.36];
const INSIDE: Rgb = [0.025, 0.01, 0.045];

/** A crystal point along +y from `-root` to `long`, `wide` across, each face its own width (`rng`), its tip three
 *  large faces and three small ones to a point a little off its axis: as a quartz grows. Its corners painted from the
 *  root's violet up to the tip's. */
function crystalGeometry(long: number, wide: number, root: number, rng: () => number): Geometry {
  const ring: Vec3[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const r = wide * (0.8 + rng() * 0.4);
    ring.push(new Vec3(Math.sin(a) * r, 0, Math.cos(a) * r));
  }
  // (the tip: the faces' top corners at two heights in turn, the large faces running further up, the point off axis)
  const shoulder = long - wide * 1.1;
  const apex = new Vec3((rng() - 0.5) * wide * 0.25, long + wide * 0.6, (rng() - 0.5) * wide * 0.25);
  const at = (k: number, y: number): Vec3 => new Vec3(ring[k % 6].x, y, ring[k % 6].z);
  const top = (k: number): Vec3 => at(k, shoulder + (k % 2 ? wide * 0.45 : 0));
  const points: Vec3[] = [];
  const tri = (a: Vec3, b: Vec3, c: Vec3): void => { points.push(a, b, c); };
  for (let k = 0; k < 6; k++) {
    const foot = [at(k, -root), at(k + 1, -root)];
    tri(foot[0], foot[1], top(k + 1));
    tri(foot[0], top(k + 1), top(k));
    tri(top(k), top(k + 1), apex);
  }
  const positions = new Float32Array(points.length * 3);
  points.forEach((p, i) => p.toArray(positions, i * 3));
  const geo = new Geometry();
  geo.setAttribute('position', new Attribute(positions, 3));
  geo.computeVertexNormals();
  return geo;
}

/** A crystal's colour by how far up it a corner is (`up`, 0 at the rock to 1 at the tip). */
function violet(up: number): Rgb {
  const low = blend(ROOT, MIDDLE, ramp(0, 0.5, up));
  return blend(low, TIP, ramp(0.72, 1.04, up));
}

/** The rock: an icosphere pushed in and out in lumps and chips, sawn flat beneath, its top broken open into a hollow.
 *  Painted: the crust outside, the agate's pale band at the lip, the hollow's dark violet inside. */
function rockGeometry(): Geometry {
  const geo = shapes.icosahedron(ROCK.r, 12);
  shaped(geo, (p) => {
    const dir = p.clone().normalize();
    const lump = fbm(dir.x * 2.5 + 5, dir.y * 2.5, dir.z * 2.5) - 0.5;
    const chip = fbm(dir.x * 9, dir.y * 9 + 3, dir.z * 9) - 0.5;
    p.copy(dir).multiplyScalar(ROCK.r * (1 + lump * 0.32 + chip * 0.08));
    p.set(p.x * ROCK.stretch[0], p.y * ROCK.stretch[1], p.z * ROCK.stretch[2]);
    // (sawn flat beneath; the hollow a dish pressed into its top, its lip ragged)
    p.y = Math.max(p.y, -ROCK.r * 0.2);
    const across = Math.hypot(p.x / 1.15, p.z) / ROCK.hollow;
    if (p.y > 0 && across < 1) p.y = Math.min(p.y, ROCK.r * 0.42 - ROCK.deep * (1 - across * across) + chip * 0.006);
    p.y += ROCK.r * 0.2;
  });
  return painted(geo, (p) => {
    const across = Math.hypot(p.x / 1.15, p.z) / ROCK.hollow;
    const grain = fbm(p.x * 90, p.y * 90, p.z * 90);
    const crust = shade(CRUST, 0.6 + grain * 0.8);
    const rim = ramp(0.75, 0.92, across) * (1 - ramp(1.0, 1.12, across)) * ramp(ROCK.high * 0.6, ROCK.high, p.y);
    const inside = (1 - ramp(0.8, 0.95, across)) * ramp(ROCK.high * 0.4, ROCK.high * 0.7, p.y);
    return blend(blend(crust, AGATE, rim), INSIDE, inside);
  });
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const rng = mulberry(29);
  part(g, rockGeometry(), F.paintedStone);
  const floor = ROCK.r * 0.62 - ROCK.deep + 0.002;
  // (the druse: small points packed over the hollow's floor and up its sides, each leaning out from the middle)
  for (let k = 0; k < DRUSE; k++) {
    const a = k * 2.399 + rng() * 0.4;
    const out = Math.sqrt((k + 0.5) / DRUSE) * 0.92;
    const x = Math.sin(a) * out * ROCK.hollow * 1.15, z = Math.cos(a) * out * ROCK.hollow;
    const y = floor + ROCK.deep * out * out * 0.95;
    const long = 0.004 + rng() * 0.006;
    const geo = crystalGeometry(long, 0.0018 + rng() * 0.0014, 0.002, rng);
    geo.rotateZ(-Math.sin(a) * out * 1.1).rotateX(Math.cos(a) * out * 1.1).translate(x, y, z);
    part(g, painted(geo, (p) => violet(0.35 + Math.max(0, (p.y - y) / long) * 0.55)), F.crystal);
  }
  // (the crystals: each from inside the hollow, leaning out, painted from its root's deep violet to its pale tip)
  for (const [fx, fz, long, wide, leanX, leanZ] of CRYSTALS) {
    const geo = crystalGeometry(long, wide, 0.012, rng);
    geo.rotateY(rng() * Math.PI).rotateZ(leanZ).rotateX(leanX);
    const foot = new Vec3(fx * ROCK.hollow * 1.15, floor + ROCK.deep * 0.25 * (fx * fx + fz * fz), fz * ROCK.hollow);
    geo.translate(foot.x, foot.y, foot.z);
    const axis = new Vec3(0, 1, 0).applyAxisAngle(new Vec3(0, 0, 1), leanZ).applyAxisAngle(new Vec3(1, 0, 0), leanX);
    part(g, painted(geo, (p) => violet(p.clone().sub(foot).dot(axis) / (long + wide * 0.6))), F.crystal);
  }
}
