// The village's kitchen garden (its plan data/garden.ts): a fence of split pales with a gate to the henhouse's green, flagged
// paths between four raised beds, a potting shed to walk into (world/pottingShed.ts), the water butt its trough fills, the
// tools by its door and two compost bays behind it. In the houses' one grain (world/houseKit.ts).
import { Mat4, Node, Vec3 } from '../../engine/api/index.ts';
import { coarseFromAfar } from '../farCopies';
import * as shapes from '../../engine/api/shapes/index.ts';
import { BEDS, GARDEN, GATE, SHED, type Bed, type Crop } from '../../data/garden';
import { mulberry } from '../../util';
import { furrows, leaf, LEAVES } from '../cropKit';
import { roses } from '../flowers';
import { Blocks, hungLantern, shaded, type HouseMats } from '../houseKit';
import { hullOf } from '../hull';
import type { PlaceKit } from '../placeKit';
import { pottingShed } from '../pottingShed';
import { boxWithUV } from '../propKit';
import { cask } from '../yardKit';
import { bar, pumpkin, scarecrow } from './oddments';

const OAK = 0x7a5a3c, DARK = 0x54402c, BOARD = 0x94724c, SOIL = 0x3d2b1e;
/** split oak gone grey in the weather: the fence's pales, its posts and rails */
const PALES = [0x7d6a52, 0x8c775b, 0x6d5b46, 0x978064, 0x75654f], RAIL = 0x65523d, POLE = 0x6f583e;
const FLAGS = [0x86775d, 0xa39478, 0x746c56, 0x91896d, 0x9b805f], POT = 0xb5653f;
const GREENS = [0x5e9440, 0x4c7f38, 0x74a84e];
const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

// --- what's grown ---------------------------------------------------------------------------------------------------

type Plant = (b: Blocks, H: HouseMats, bed: Bed, rng: () => number) => void;
/** `make` at each place of `rows` rows by `count` in a bed, a little off the line. */
function inRows(bed: Bed, rows: number, count: number, make: (x: number, z: number, row: number) => void): void {
  for (let row = 0; row < rows; row++) {
    for (let k = 0; k < count; k++) {
      make(((k + 0.5) / count - 0.5) * (bed.long - 0.2), ((row + 0.5) / rows - 0.5) * (bed.deep - 0.2), row);
    }
  }
}

function cabbage(b: Blocks, H: HouseMats, size: number, tone: number, heart: number, turn: number): void {
  for (const [ring, lean, many] of [[1, 1.05, 6], [0.8, 0.6, 5]]) {
    for (let k = 0; k < many; k++) {
      leaf(b, H, v(0, 0.01, 0), size * 1.25 * ring, size * 1.15 * ring, turn + ring + k * Math.PI * 2 / many, lean, tone, LEAVES.cabbage);
    }
  }
  const ball = b.mesh(shapes.sphere(size * 0.44, 9, 6), H.dressed, shaded(heart, 0, size * 0.4, 0.3));
  ball.position.y = size * 0.42;
}

const CROPS: Record<Crop, Plant> = {
  // green and red cabbages by turns, and leeks along the back
  cabbages(b, H, bed, rng) {
    inRows(bed, 3, 4, (x, z, row) => {
      const red = row === 1;
      cabbage(b.at(x, 0, z), H, 0.2 + rng() * 0.04, red ? 0x6d4a70 : GREENS[1], red ? 0x7f4468 : 0xa9c878, rng() * 3);
    });
  },
  // carrots, lettuces, onions: a row each, two of carrots showing their shoulders
  roots(b, H, bed, rng) {
    inRows(bed, 4, 7, (x, z, row) => {
      const at = b.at(x, 0, z, rng() * 6);
      if (row === 1) {
        for (let k = 0; k < 7; k++) leaf(at, H, v(0, 0, 0), 0.16, 0.13, k * 0.9, k < 4 ? 0.95 : 0.35, 0x9cc35a, LEAVES.lettuce);
        return;
      }
      if (row === 2) {
        for (let k = 0; k < 4; k++) bar(at, H, v(0, 0.03, 0), v(Math.cos(k * 1.6) * 0.09, 0.3 + rng() * 0.06, Math.sin(k * 1.6) * 0.09), 0.008, GREENS[2], false);
        at.mesh(shapes.sphere(0.045, 8, 5), H.dressed, 0xc9974e).position.y = 0.02;
        return;
      }
      at.mesh(shapes.cylinder(0.026, 0.02, 0.05, 7), H.dressed, 0xd9762c).position.y = 0.012;
      for (let k = 0; k < 6; k++) leaf(at, H, v(0, 0.03, 0), 0.2 + rng() * 0.07, 0.05, k * 1.05, 0.3 + rng() * 0.35, GREENS[k % 3]);
    });
  },
  // runner beans up two wigwams of poles, red in flower
  beans(b, H, _bed, rng) {
    for (const x of [-0.55, 0.55]) {
      const hut = b.at(x, 0, 0), top = v(0, 1.75, 0);
      for (let k = 0; k < 6; k++) {
        const a = k * Math.PI / 3 + 0.3, foot = v(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.6), over = foot.clone().multiplyScalar(-0.16).setY(1.98);
        bar(hut, H, foot, over, 0.014, 0xa98a58, false);
        for (let n = 0; n < 18; n++) {
          const t = 0.04 + n * 0.052, at = foot.clone().lerp(top, t);
          leaf(hut, H, at, 0.17 - t * 0.05, 0.14 - t * 0.04, a + (rng() - 0.5) * 3, 0.7 + rng() * 0.7, GREENS[n % 3]);
          if (n % 5 === 1) {
            const flower = hut.mesh(shapes.octahedron(0.028), H.dressed, 0xd5402c);
            flower.position.copy(at).multiplyScalar(1.06);
            flower.castShadow = false;
          }
          if (n % 7 === 2) bar(hut, H, at, v(at.x * 1.1, at.y - 0.16, at.z * 1.1), 0.009, 0x7fae4a, false);
        }
      }
      const tie = hut.mesh(shapes.torus(0.05, 0.013, 5, 10).rotateX(Math.PI / 2), H.dressed, 0xb79c6a);
      tie.position.y = 1.72;
    }
  },
  // pumpkins on their vines
  pumpkins(b, H, _bed, rng) {
    const set: [number, number, number, number][] = [[-0.55, -0.35, 0.23, 0xc7702c], [0.4, -0.42, 0.17, 0xd98a3a], [0.02, 0.2, 0.2, 0xc7702c], [-0.6, 0.45, 0.14, 0x8f9a4a], [0.62, 0.4, 0.19, 0xd98a3a]];
    set.forEach(([x, z, r, tone], k) => {
      pumpkin(b.at(x, 0, z, k), H, r, tone);
      const next = set[(k + 1) % set.length];
      const middle = v((x + next[0]) / 2 + 0.1, 0.035, (z + next[1]) / 2 - 0.1);
      bar(b, H, v(x, 0.03, z), middle, 0.012, GREENS[1], false);
      bar(b, H, middle, v(next[0], 0.03, next[1]), 0.012, GREENS[1], false);
      for (let n = 0; n < 5; n++) {
        const a = n * 1.3 + k, far = r + 0.07 + rng() * 0.1;
        leaf(b, H, v(x + Math.cos(a) * far, 0.02, z + Math.sin(a) * far), 0.24, 0.23, rng() * 6, 0.75 + rng() * 0.4, GREENS[n % 3], LEAVES.vine);
      }
    });
  },
};

/** the ridges each crop's soil is earthed up in, its rows' */
const ROWS: Record<Crop, number> = { beans: 3, cabbages: 3, pumpkins: 4, roots: 4 };

/** A raised bed: boards pegged at its corners, dark soil, its crop, and a slate with its name's stripe. (Its posts stand
 *  a finger proud of its boards, and its earth under the furrows: in one plane with them they flickered.) */
function bed(b: Blocks, H: HouseMats, one: Bed, seed: number): void {
  const { long, deep } = one, high = 0.26;
  b.trim(long - 0.08, high - 0.085, deep - 0.08, 0, 0, 0, H.dressed, SOIL);
  for (const s of [-1, 1]) {
    b.box(long, high, 0.06, 0, 0, s * (deep / 2 - 0.03), H.dressed, BOARD);
    b.box(0.06, high, deep - 0.12, s * (long / 2 - 0.03), 0, 0, H.dressed, OAK);
    for (const e of [-1, 1]) b.box(0.09, high + 0.07, 0.09, s * (long / 2 - 0.032), 0, e * (deep / 2 - 0.032), H.dressed, DARK);
  }
  const rng = mulberry(seed);
  furrows(b, H, long - 0.12, deep - 0.12, high - 0.06, ROWS[one.crop], SOIL, rng);
  CROPS[one.crop](b.at(0, high - 0.045, 0), H, one, rng);
}

// --- the fence, the paths -------------------------------------------------------------------------------------------

/** The fence of pales split by hand, no two of a width, a height or a colour, nailed to two rails between round posts
 *  (it was white pickets; from Kenneth: "Change the fence to plain wood too"). */
function fence(b: Blocks, H: HouseMats): void {
  const { halfX, halfZ } = GARDEN, high = 0.82, split = mulberry(4021);
  const pale = (side: Blocks, x: number, tall: number, z: number): void => {
    const one = side.box(0.082 + split() * 0.034, tall, 0.02 + split() * 0.008, x, 0.03, z, H.dressed, shaded(PALES[Math.floor(split() * PALES.length)], -0.45, 0.1, 0.3));
    one.rotation.z = (split() - 0.5) * 0.05;
  };
  const run = (x0: number, z0: number, x1: number, z1: number): void => {
    const long = Math.hypot(x1 - x0, z1 - z0), side = b.at(x0, 0, z0, Math.atan2(-(z1 - z0), x1 - x0));
    const posts = Math.max(1, Math.round(long / 1.7)), pales = Math.round(long / 0.155);
    for (let k = 0; k <= posts; k++) {
      const x = long * k / posts, top = high + 0.12 + split() * 0.1;
      bar(side, H, v(x, 0, 0), v(x + (split() - 0.5) * 0.03, top, 0), 0.056, POLE);
      side.trim(0.07, 0.012, 0.07, x, top, 0, H.dressed, 0xa58c68);
    }
    for (const y of [0.22, 0.6]) side.box(long, 0.065, 0.045, long / 2, y, 0, H.dressed, RAIL);
    for (let k = 0; k < pales; k++) pale(side, (k + 0.5) * long / pales, high - 0.1 + split() * 0.13, 0.035);
  };
  run(-halfX, -halfZ, GATE.x - GATE.half, -halfZ);
  run(GATE.x + GATE.half, -halfZ, halfX, -halfZ);
  run(halfX, -halfZ, halfX, halfZ);
  run(halfX, halfZ, -halfX, halfZ);
  run(-halfX, halfZ, -halfX, -halfZ);
  // the gate, stood open into the garden, under an arch of roses
  const leafed = b.at(GATE.x + GATE.half - 0.04, 0, -halfZ, -1.35);
  for (const y of [0.18, 0.62]) leafed.box(GATE.half * 2 - 0.12, 0.07, 0.035, -GATE.half + 0.06, y, 0, H.dressed, RAIL);
  bar(leafed, H, v(-0.08, 0.2, -0.02), v(-GATE.half * 2 + 0.2, 0.62, -0.02), 0.02, RAIL, false);
  for (let k = 0; k < 7; k++) pale(leafed, -0.1 - k * 0.165, 0.7 + split() * 0.1, 0.028);
  const rng = mulberry(913), rise = 2.05;
  const over = (t: number, z: number): Vec3 => {
    const a = Math.PI * t;
    return v(GATE.x - Math.cos(a) * (GATE.half + 0.08), rise + Math.sin(a) * 0.5, -halfZ + z);
  };
  for (const z of [-0.2, 0.2]) {
    for (const s of [-1, 1]) bar(b, H, v(GATE.x + s * (GATE.half + 0.08), 0, -halfZ + z), v(GATE.x + s * (GATE.half + 0.08), rise + 0.04, -halfZ + z), 0.034, POLE);
    for (let k = 0; k < 8; k++) bar(b, H, over(k / 8, z), over((k + 1) / 8, z), 0.026, POLE);
  }
  for (let k = 0; k <= 8; k++) bar(b, H, over(k / 8, -0.2), over(k / 8, 0.2), 0.016, POLE, false);
  const blooms: { at: Vec3; way: Vec3; r: number; tone: number }[] = [];
  for (let k = 0; k < 160; k++) {
    // (up both its legs and over)
    const t = rng(), leg = rng() < 0.5, z = (rng() - 0.5) * 0.46, side = rng() < 0.5 ? -1 : 1;
    const at = leg ? v(GATE.x + side * (GATE.half + 0.08), 0.2 + rng() * 1.85, -halfZ + z) : over(t, z);
    leaf(b, H, at, 0.15, 0.12, rng() * 6, 0.5 + rng() * 1.2, GREENS[k % 3]);
    if (k % 5) continue;
    // (each looks out from the arch, whichever side of it it grew on)
    const way = v(leg ? side * 0.8 : 0, leg ? 0.35 : 0.9, z < 0 ? -0.9 : 0.9).add(v(rng() - 0.5, (rng() - 0.5) * 0.5, rng() - 0.5)).normalize();
    blooms.push({ at: at.clone().addScaledVector(way, 0.04), way, r: 0.05 + rng() * 0.022, tone: k / 5 });
  }
  b.mesh(roses(blooms, rng), H.dressed, 0xffffff).castShadow = false;
}

/** Flags laid along the paths: to the beds from the gate, past the shed's door. */
function paths(b: Blocks, H: HouseMats): void {
  const rng = mulberry(311), laid = (x0: number, z0: number, x1: number, z1: number): void => {
    const rows = Math.max(1, Math.round((z1 - z0) / 0.39));
    let z = z0;
    for (let j = 0; j < rows; j++) {
      const d = (z1 - z) / (rows - j) * (j + 1 === rows ? 1 : 0.78 + rng() * 0.42);
      for (let x = x0; x < x1 - 0.025;) {
        const w = x1 - x < 0.91 ? x1 - x : 0.33 + rng() * 0.37;
        const flag = b.trim(w - 0.019, 0.048 + rng() * 0.019, d - 0.017,
          x + w / 2, -0.032, z + d / 2, H.fieldstone, FLAGS[Math.floor(rng() * FLAGS.length)]);
        flag.rotation.y = (rng() - 0.5) * 0.066;
        flag.rotation.x = (rng() - 0.5) * 0.029;
        x += w;
      }
      z += d;
    }
  };
  laid(-4.65, -0.5, 0.1, 0.5);
  laid(0.1, -2.6, 1.25, 2.4);
}

// --- the work round it ----------------------------------------------------------------------------------------------

/** The butt at the gutter's end, a downpipe into it and a can under its tap; the spade, the fork and the rake against
 *  the shed; a trug of what's been picked. */
function water(b: Blocks, H: HouseMats): void {
  const { x, halfX, halfZ, eaves } = SHED, left = x - halfX;
  const butt = b.at(left + 0.42, 0, -halfZ - 0.5);
  cask(butt, H, 0.31, 0.95, 77);
  bar(b, H, v(left + 0.42, eaves - 0.16, -halfZ - 0.17), v(left + 0.42, 1.25, -halfZ - 0.2), 0.03, DARK);
  bar(b, H, v(left + 0.42, 1.25, -halfZ - 0.2), v(left + 0.42, 0.97, -halfZ - 0.42), 0.03, DARK);
  bar(butt, H, v(-0.3, 0.3, 0), v(-0.4, 0.3, 0), 0.018, 0xb58a3c);
  const can = b.at(left - 0.12, 0, -halfZ - 0.52, 2.7);
  can.mesh(shapes.cylinder(0.12, 0.13, 0.25, 13), H.dressed, POT).position.y = 0.125;
  bar(can, H, v(0.1, 0.08, 0), v(0.34, 0.3, 0), 0.018, POT);
  can.mesh(shapes.cylinder(0.05, 0.025, 0.04, 10).rotateZ(-0.8), H.dressed, POT).position.set(0.36, 0.31, 0);
  can.mesh(shapes.torus(0.1, 0.012, 5, 14, Math.PI * 1.15), H.dressed, POT).position.set(-0.05, 0.25, 0);
  const lean = (at: number, head: (tool: Blocks) => void): void => {
    const tool = b.at(x + at, 0, -halfZ - 0.42);
    tool.g.rotation.x = 0.2;
    bar(tool, H, v(0, 0.25, 0), v(0, 1.35, 0), 0.017, 0xa98a58);
    head(tool);
  };
  lean(-0.2, (t) => { t.box(0.17, 0.27, 0.02, 0, 0, 0, H.dressed, 0x7d8184); t.box(0.13, 0.03, 0.03, 0, 1.34, 0, H.dressed, DARK); });
  lean(0.25, (t) => {
    for (const k of [-1, 0, 1]) bar(t, H, v(k * 0.055, 0, 0), v(k * 0.055, 0.25, 0), 0.008, 0x7d8184);
    t.box(0.14, 0.025, 0.025, 0, 0.25, 0, H.dressed, 0x7d8184);
  });
  lean(0.75, (t) => { t.box(0.36, 0.03, 0.03, 0, 0.24, 0, H.dressed, 0x7d8184); for (let k = 0; k < 8; k++) t.trim(0.012, 0.03, 0.08, -0.16 + k * 0.046, 0.22, 0.05, H.dressed, 0x7d8184); });
}

/** Two bays of boards behind the shed: one filling, one rotted down and dug into. */
function compost(b: Blocks, H: HouseMats): void {
  const wide = 1.15, deep = 0.85, high = 0.72;
  for (let bay = 0; bay < 2; bay++) {
    const at = b.at(bay * (wide + 0.06), 0, 0), rng = mulberry(600 + bay);
    for (const x of [-wide / 2, wide / 2]) {
      for (const z of [-deep / 2, deep / 2]) at.box(0.09, high + 0.08, 0.09, x, 0, z, H.dressed, DARK);
      for (let k = 0; k < 4; k++) at.box(0.035, 0.13, deep, x, 0.03 + k * 0.175, 0, H.dressed, k % 2 ? OAK : BOARD);
    }
    for (let k = 0; k < 4; k++) at.box(wide, 0.13, 0.035, 0, 0.03 + k * 0.175, deep / 2, H.dressed, k % 2 ? BOARD : OAK);
    for (let k = 0; k < (bay ? 2 : 3); k++) at.box(wide, 0.13, 0.035, 0, 0.03 + k * 0.175, -deep / 2, H.dressed, k % 2 ? OAK : BOARD);
    const pile = at.mesh(shapes.sphere(1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(wide * 0.47, bay ? 0.42 : 0.66, deep * 0.46), H.dressed, shaded(bay ? 0x3a291b : 0x5d5230, 0, 0.5, 0.4));
    pile.position.y = 0.1;
    if (bay) continue;
    for (let k = 0; k < 16; k++) leaf(at, H, v((rng() - 0.5) * 0.7, 0.55 + rng() * 0.12, (rng() - 0.5) * 0.4), 0.15, 0.09, rng() * 6, 1.1 + rng() * 0.6, [0x8a9a48, 0xb08a3c, 0x6f8a3a][k % 3]);
  }
}

/** What a body is kept off by, drawn nowhere: a box of (w, d) about (x, z) of the garden's own, `high` tall. */
function keepOff({ wall }: PlaceKit, x: number, z: number, w: number, d: number, high: number): void {
  const slab = hullOf(boxWithUV(w, high, d));
  wall.addGeometry(slab.geometry, new Mat4().makeTranslation(GARDEN.x + x, high / 2, GARDEN.z + z), false, 'keep', slab.planes, 'garden');
}

function keeps(kit: PlaceKit): void {
  const { halfX: X, halfZ: Z } = GARDEN, G = SHED, thick = 0.12, low = 1.2, tall = 2;
  const before = GATE.x - GATE.half, after = GATE.x + GATE.half;
  keepOff(kit, (before - X) / 2, -Z, before + X, thick, low);
  keepOff(kit, (after + X) / 2, -Z, X - after, thick, low);
  keepOff(kit, 0, Z, X * 2, thick, low);
  for (const s of [-1, 1]) keepOff(kit, s * X, 0, thick, Z * 2, low);
  for (const one of BEDS) keepOff(kit, one.x, one.z, one.long, one.deep, low);
  // (the shed's walls and, inside, its benches and its shelves; its doorway open)
  for (const s of [-1, 1]) {
    keepOff(kit, G.x, G.z + s * (G.halfZ - 0.28), G.halfX * 2, 0.7, tall);
    keepOff(kit, G.x - G.halfX, G.z + s * (G.halfZ + G.door) / 2, 0.16, G.halfZ - G.door, tall);
  }
  keepOff(kit, G.x + G.halfX - 0.2, G.z, 0.5, G.halfZ * 2, tall);
  // (the strips either side of it, taken up by the butt and the tools, and the compost)
  keepOff(kit, G.x, -2.0, 3.5, 0.65, low);
  keepOff(kit, 2.8, 2.1, 2.5, 0.95, low);
}

/** A lantern on a post by the gate, off an arm braced to it: its glass lit as the hour sets, no light of its own. */
function lanternPost(b: Blocks, H: HouseMats, kit: PlaceKit): void {
  b.box(0.11, 2.45, 0.11, 0, 0, 0, H.oak);
  b.box(0.17, 0.05, 0.17, 0, 2.45, 0, H.dressed, DARK);
  b.box(0.2, 0.16, 0.2, 0, 0, 0, H.dressed, FLAGS[2]);
  b.trim(0.07, 0.07, 0.5, 0, 2.26, -0.24, H.oak);
  bar(b, H, v(0, 1.9, -0.05), v(0, 2.27, -0.36), 0.022, OAK);
  hungLantern(b, kit.M.lantern, kit.M.lanternIron, 0, 1.9, -0.42);
  keepOff(kit, GATE.x - GATE.half - 0.42, -GARDEN.halfZ - 0.2, 0.2, 0.2, 2.4);
}

export function build(kit: PlaceKit): void {
  const H = kit.M.house, node = new Node();
  node.name = 'kitchen garden';
  // (drawn only where it's in view, as the houses' yards are)
  node.userData.mergeApart = true;
  coarseFromAfar(node);
  node.position.set(GARDEN.x, 0, GARDEN.z);
  kit.scene.add(node);
  const b = new Blocks(node);
  paths(b, H);
  fence(b, H);
  BEDS.forEach((one, k) => bed(b.at(one.x, 0, one.z), H, one, 70 + k));
  scarecrow(b.at(BEDS[0].x + 0.05, 0.15, BEDS[0].z + 0.26, Math.PI + 0.25));
  pottingShed(b.at(SHED.x, 0, SHED.z), H, { glass: kit.M.lantern, iron: kit.M.lanternIron });
  water(b, H);
  compost(b.at(2.2, 0, 2.1), H);
  lanternPost(b.at(GATE.x - GATE.half - 0.42, 0, -GARDEN.halfZ - 0.2), H, kit);
  keeps(kit);
}
