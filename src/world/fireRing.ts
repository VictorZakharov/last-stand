// The village's campfire's ring of stones: whole, rounded field stones of a dozen sizes and colours laid round the
// bed, each lumpy in its own way, sooted on the side facing the flames and on its top toward them, darker where it
// sits in the earth. A few were split in two by the heat, and from above each read as a round stone sliced clean
// through, a flat cut and an even gap (from review, "why perfectly cut stones in half ?"): a ring a person lays is
// whole stones, so they're whole. From play, the ring the biomes' bonfires
// share read as "flat grey boxes with a cross cut in them": nine copies of one faceted rock, the village's ashlar's
// blocks and joints mapped over it. Each stone is laid by its own width round the ring, the next beside it with a
// finger's gap, as a ring is laid by hand: each at a set angle whatever its size, neighbours ran into each other, one
// lumpy band ("merged stones", "fused stones"; `lab village --only campfireStonesApart`). One mesh, one draw, its
// colours a vertex's.
import {
  Attribute, Color, Euler, Geometry, Mat4, Material, Maths, mergeGeometries, mergeVertices, Mesh, Quat, Vec3,
} from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { valueNoise3 } from '../core/patterns';
import { boxUVs } from './rockGeo';
import { mulberry, TAU } from '../util';

/** the ring: how many stones, how far out their middles lie from the fire's (m), and how much either varies */
export const RING = { count: 13, radius: 0.8, wander: 0.06 };
/** the gap between neighbours round the ring at its radius (m): the least, and how much more at random */
const GAP = { least: 0.012, more: 0.02 };
/** a stone's size (its radius, m, the least and the most) and its proportions (along the ring, up, across it) */
const SIZE = { least: 0.12, most: 0.22 };
const LONG = { least: 1.05, most: 1.55 };
const HIGH = { least: 0.55, most: 0.85 };
/** the field stones' colours (linear RGB): greys, a warm brown, a bluish slate, an ochre, a dark basalt */
const STONE_COLOURS: readonly [number, number, number][] = [
  [0.26, 0.25, 0.23], [0.32, 0.3, 0.27], [0.22, 0.18, 0.14], [0.2, 0.21, 0.23], [0.3, 0.23, 0.14], [0.12, 0.12, 0.12],
  [0.38, 0.36, 0.32],
];
/** how dark the soot leaves the face toward the flames (a share of its own colour), and the earth at its foot */
const SOOT = 0.08;
const EARTHED = 0.55;
/** how far up the stone the earth's darkening reaches (m), and the soot's from the top down toward the fire */
const EARTH_UP = 0.035;

/**
 * A rounded stone about a unit across: an icosphere pushed in and out by two sizes of solid noise, smooth (its points
 * shared, so it shades round, not faceted), its foot flattened to sit on the ground.
 */
function stoneShape(seed: number): Geometry {
  const sphere = shapes.icosahedron(1, 3);
  sphere.deleteAttribute('normal');
  sphere.deleteAttribute('uv');
  const g = mergeVertices(sphere);
  const p = g.attributes.position;
  const v = new Vec3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const lump = valueNoise3(v.x * 1.3, v.y * 1.3, v.z * 1.3, seed) - 0.5;
    const knob = valueNoise3(v.x * 3.1, v.y * 3.1, v.z * 3.1, seed + 1) - 0.5;
    const pit = valueNoise3(v.x * 7, v.y * 7, v.z * 7, seed + 2) - 0.5;
    v.multiplyScalar(1 + 0.42 * lump + 0.16 * knob + 0.05 * pit);
    if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.15;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** One stone of the ring as it lies: its shape scaled, turned along the ring and placed, in the world's frame. */
interface Laid { shape: Geometry; matrix: Mat4; colour: Color }

/** The stone at place `k` of the ring, laid at angle 0 round a fire at the origin and `grow` times its size. */
function layStone(k: number, rng: () => number, grow: number, shapes: Map<number, Geometry>): Laid[] {
  const out = RING.radius + (rng() - 0.5) * 2 * RING.wander;
  const size = (SIZE.least + (SIZE.most - SIZE.least) * rng() ** 1.4) * grow;
  const scale = new Vec3(
    size * (LONG.least + (LONG.most - LONG.least) * rng()), size * (HIGH.least + (HIGH.most - HIGH.least) * rng()), size,
  );
  const base = STONE_COLOURS[Math.floor(rng() * STONE_COLOURS.length)];
  const shade = 0.85 + rng() * 0.3;
  const colour = new Color(base[0] * shade, base[1] * shade, base[2] * shade);
  // (laid along the ring, a little askew, tipped a little, sunk to sit in the earth)
  const turn = new Euler((rng() - 0.5) * 0.25, Math.PI / 2 + (rng() - 0.5) * 0.6, (rng() - 0.5) * 0.25);
  const at = new Vec3(out, scale.y * 0.3, 0);
  const matrix = new Mat4().compose(at, new Quat().setFromEuler(turn), scale);
  return [{ shape: shapeOf(shapes, 101 + k * 7), matrix, colour }];
}

/** A stone's shape, made once for every pass of the ring's fitting (its size is its matrix's): made afresh each pass,
 *  the ring took 40 ms at boot. */
function shapeOf(shapes: Map<number, Geometry>, seed: number): Geometry {
  let shape = shapes.get(seed);
  if (!shape) shapes.set(seed, shape = stoneShape(seed));
  return shape;
}

/** How far round the ring a stone laid at angle 0 reaches each way (rad, its points' angles from the fire's middle). */
function reachRound(laid: readonly Laid[]): { from: number; to: number } {
  let from = Infinity;
  let to = -Infinity;
  const v = new Vec3();
  for (const { shape, matrix } of laid) {
    const p = shape.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrix);
      const angle = Math.atan2(v.z, v.x);
      from = Math.min(from, angle);
      to = Math.max(to, angle);
    }
  }
  return { from, to };
}

/** The ring's stones laid at angle 0, each with how far round it reaches, all `grow` times their size. */
function stonesAt(grow: number, shapes: Map<number, Geometry>):
  { laid: Laid[]; from: number; to: number }[] {
  const rng = mulberry(4242);
  return Array.from({ length: RING.count }, (_, k) => {
    const laid = layStone(k, rng, grow, shapes);
    return { laid, ...reachRound(laid) };
  });
}

/**
 * The ring's stones laid side by side round a fire at the origin: each by its own reach, the next beside it past a gap,
 * the whole shrunk till it fits round once (grown back where it falls short) and its gaps evened out. Kept apart by
 * their angles from the middle, no two can meet, however far in or out each lies.
 */
function layRing(): { laid: Laid[]; angle: number }[] {
  const gaps = Array.from({ length: RING.count }, (_, k) => (GAP.least + GAP.more * mulberry(77 + k)()) / RING.radius);
  const gapsRound = gaps.reduce((sum, gap) => sum + gap, 0);
  const shapes = new Map<number, Geometry>();
  let grow = 1;
  let stones = stonesAt(grow, shapes);
  // (each stone's reach round is near its size: two rounds of shrinking settle it within a hair)
  for (let round = 0; round < 3; round++) {
    const reach = stones.reduce((sum, stone) => sum + stone.to - stone.from, 0);
    if (reach + gapsRound <= TAU) break;
    grow *= (TAU - gapsRound) / reach * 0.995;
    stones = stonesAt(grow, shapes);
  }
  const reach = stones.reduce((sum, stone) => sum + stone.to - stone.from, 0);
  const spare = (TAU - gapsRound - reach) / RING.count;
  let cursor = 0;
  return stones.map((stone, k) => {
    const angle = cursor - stone.from;
    cursor += stone.to - stone.from + gaps[k] + spare;
    return { laid: stone.laid, angle };
  });
}

/** A laid stone in the world's frame: smooth normals, box-mapped uvs in metres, its colours soot and earth. */
function finish(laid: Laid, fire: Vec3, rng: () => number): Geometry {
  const g = laid.shape;
  g.applyMatrix4(laid.matrix);
  g.computeVertexNormals();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const colours = new Float32Array(p.count * 3);
  const v = new Vec3();
  const normal = new Vec3();
  const toFire = new Vec3();
  const salt = Math.floor(rng() * 1000);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    normal.fromBufferAttribute(n, i);
    toFire.set(fire.x - v.x, 0, fire.z - v.z).normalize();
    // (soot on the face toward the flames, and over the top on that side; patchy, as smoke leaves it)
    const facing = Math.max(0, normal.dot(toFire));
    const topToward = Math.max(0, normal.y) * Math.max(0, toFire.dot(new Vec3(normal.x, 0, normal.z).normalize()) + 0.3);
    const patch = valueNoise3(v.x * 9, v.y * 9, v.z * 9, salt);
    const soot = Math.min(1, (facing ** 0.7 + topToward * 0.9) * (0.7 + 0.6 * patch));
    const earth = 1 - Maths.smoothstep(v.y, 0, EARTH_UP);
    const grain = 0.75 + 0.5 * valueNoise3(v.x * 23, v.y * 23, v.z * 23, salt + 1);
    const lit = grain * Maths.lerp(1, SOOT, soot * 0.9) * Maths.lerp(1, EARTHED, earth);
    colours[i * 3] = laid.colour.r * lit;
    colours[i * 3 + 1] = laid.colour.g * lit;
    colours[i * 3 + 2] = laid.colour.b * lit;
  }
  g.setAttribute('color', new Attribute(colours, 3));
  const flat = g.toNonIndexed();
  g.dispose();
  flat.setAttribute('uv', new Attribute(new Float32Array(flat.attributes.position.count * 2), 2));
  boxUVs(flat);
  return flat;
}

const prebuiltRingGeos = new Map<string, Geometry>();

/** Seed a prebuilt campfire stone ring geometry (from a boot worker) for `(x, z)`. */
export function seedFireRingGeometry(x: number, z: number, geometry: Geometry): void {
  prebuiltRingGeos.set(`${x}|${z}`, geometry);
}

/** Build the merged campfire stone ring geometry around `(x, z)` (worker-safe). */
export function buildFireRingGeometry(x: number, z: number): Geometry {
  const key = `${x}|${z}`;
  const seeded = prebuiltRingGeos.get(key);
  if (seeded) return seeded;
  const rng = mulberry(4243);
  const fire = new Vec3(x, 0, z);
  const stones: Geometry[] = [];
  const round = new Mat4();
  for (const { laid, angle } of layRing()) {
    // (turned round the fire's middle to its place, then moved to the fire: angle 0 lay along +x)
    round.makeRotationY(-angle).premultiply(new Mat4().makeTranslation(x, 0, z));
    for (const one of laid) stones.push(finish({ ...one, matrix: one.matrix.clone().premultiply(round) }, fire, rng));
  }
  const merged = mergeGeometries(stones)!;
  for (const stone of stones) stone.dispose();
  return merged;
}

/** The ring of stones round the fire at (x, z), as one mesh in `material` (coloured by its vertices). */
export function fireRing(x: number, z: number, material: Material): Mesh {
  const ring = new Mesh(buildFireRingGeometry(x, z), material);
  ring.name = 'campfire stones';
  ring.castShadow = ring.receiveShadow = true;
  return ring;
}
