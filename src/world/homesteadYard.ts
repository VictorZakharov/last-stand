// Before the Homestead (`homesteadHouse.ts`): its porch's posts, a bench under a window to sit on, a letter box by the
// path, a clipped hedge and beds of flowers under the windows, a split-rail fence with a gap for the path, and the
// winter's logs stacked against its end. In the cottage's own frame, clear of its door and the path from it.
import { Vec3, type Material, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SETTLE } from '../data/joinery';
import type { Cottage } from '../data/village';
import type { Obstacle } from '../types';
import { mulberry } from '../util';
import { bush, flowers, soil } from './flowers';
import { PORCH, porchPost } from './homesteadHouse';
import type { Blocks, HouseMats, OutsideMats } from './houseKit';
import { geometryOfProp } from './propRows';
import type { Seat } from './seats';
import { stackedLogs } from './tavernYard';
import { COTTAGE } from './villagePlan';
import { Yard, tub, type Worn } from './yardKit';

const FACE = COTTAGE.d / 2, OAK = 0x7a5432, POST = 0x5f4229;
const BENCH = { x: 2.15, z: 2.86, turn: 0 };
/** the letter box, and the fence's runs: where each starts and ends (m, the cottage's frame), clear of its path and
 *  short of the road's curb, where grass came up through its corner post */
const LETTERS = { x: 1.55, z: 5.05, turn: -0.35 };
const FENCE: readonly [from: [number, number], to: [number, number]][] = [[[1.75, 4.85], [3.6, 4.85]], [[3.6, 4.85], [3.6, 3.1]]];
const LOGS = { x: COTTAGE.w / 2 + 0.42, z: 0.1, turn: Math.PI / 2, long: 1.9 };
const BED = { x: -2.25, z: FACE + 0.52, half: 1.0, deep: 0.5 };

/** the ground worn before its porch, its bench and its letter box, and turned for the bed */
export const HOMESTEAD_WORN: readonly Worn[] = [
  [0, FACE + 1.1, 1.15], [BENCH.x, 3.4, 0.7], [LETTERS.x - 0.4, LETTERS.z, 0.45], [BED.x - 0.5, BED.z, 0.5], [BED.x + 0.5, BED.z, 0.5],
];

/** The Homestead's front built into `scene` before cottage `c`; its seat returned. */
export function homesteadYard(scene: Node, c: Cottage, M: OutsideMats & { rackPlanks: Material }, obstacles: Obstacle[]): Seat[] {
  const yard = new Yard(scene, c, obstacles), H = M.house;
  for (const s of [-1, 1]) yard.stand('homestead porch post', { x: s * PORCH.half, z: FACE + PORCH.out, turn: 0 }, (b) => porchPost(b, H, s));
  yard.stand('homestead letter box', LETTERS, (b) => letterBox(b, H));
  yard.stand('homestead tub', { x: -PORCH.half - 0.42, z: FACE + PORCH.out + 0.1, turn: 0.4 }, (b) => tub(b, H, 0.24, 0.38, 31));
  yard.stand('homestead bed', { x: BED.x, z: BED.z, turn: 0 }, (b) => bed(b, H));
  yard.stand('homestead woodpile', LOGS, (b) => stackedLogs(b, H, { long: LOGS.long, rows: 7, r: 0.075, deep: 0.42 }));
  FENCE.forEach(([from, to], k) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    yard.stand('homestead fence', { x: (from[0] + to[0]) / 2, z: (from[1] + to[1]) / 2, turn: Math.atan2(from[1] - to[1], to[0] - from[0]) }, (b) => fence(b, H, long, 711 + k));
  });
  return [yard.seat('homestead settle', SETTLE, geometryOfProp(SETTLE), M.rackPlanks, BENCH)];
}

/** Split rails between posts, `long` along x: each rail cloven, so no two are straight or alike. */
function fence(b: Blocks, H: HouseMats, long: number, seed: number): void {
  const rng = mulberry(seed), bays = Math.max(1, Math.round(long / 1.05)), each = long / bays;
  for (let k = 0; k <= bays; k++) {
    const post = b.mesh(shapes.cylinder(0.05, 0.062, 0.92, 7), H.dressed, POST);
    post.position.set(-long / 2 + k * each, 0.46, 0);
    post.rotation.set((rng() - 0.5) * 0.07, rng() * 3, (rng() - 0.5) * 0.07);
    const cut = b.mesh(shapes.cylinder(0.044, 0.05, 0.02, 7), H.dressed, 0xb08a5c);
    cut.position.set(post.position.x, 0.925, 0);
    cut.castShadow = false;
  }
  for (let k = 0; k < bays; k++) for (const y of [0.34, 0.68]) {
    const from = new Vec3(-long / 2 + k * each - 0.09, y + (rng() - 0.5) * 0.05, 0.05), to = new Vec3(from.x + each + 0.18, y + (rng() - 0.5) * 0.05, 0.045);
    const way = to.clone().sub(from), rail = b.mesh(shapes.cylinder(0.026, 0.037, way.length(), 5), H.dressed, [0x8a6a48, 0x7c5c3c, 0x957452][k % 3]);
    rail.position.copy(from).add(to).multiplyScalar(0.5);
    rail.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), way.normalize());
  }
}

/** A letter box on its post: a small house of boards with a shingled roof, a slot, and a brass flag up. */
function letterBox(b: Blocks, H: HouseMats): void {
  b.box(0.09, 1.02, 0.09, 0, 0, 0, H.dressed, POST);
  const at = b.at(0, 1.0, 0);
  at.box(0.34, 0.04, 0.44, 0, 0, 0, H.dressed, OAK);
  at.box(0.28, 0.2, 0.38, 0, 0.04, 0, H.dressed, 0x5c7553);
  for (const s of [-1, 1]) {
    const strut = at.trim(0.04, 0.2, 0.04, s * 0.09, -0.16, 0, H.dressed, POST);
    strut.rotation.z = -s * 0.7;
    for (let row = 0; row < 3; row++) {
      const shingle = at.trim(0.1, 0.018, 0.46, 0, 0, 0, H.dressed, [0xb0793f, 0x9c6a38, 0xbf8a4e][(row + (s > 0 ? 1 : 0)) % 3]);
      shingle.position.set(s * (0.2 - row * 0.068), 0.235 + row * 0.047 + 0.006, 0);
      shingle.rotation.z = -s * 0.5;
    }
  }
  at.trim(0.17, 0.035, 0.01, 0, 0.15, 0.191, H.dressed, 0x1b1410);
  at.trim(0.2, 0.012, 0.02, 0, 0.19, 0.195, H.dressed, 0xc99a3c);
  at.trim(0.012, 0.17, 0.02, 0.152, 0.1, 0.06, H.dressed, 0xc99a3c);
  at.trim(0.012, 0.055, 0.1, 0.152, 0.22, 0.09, H.dressed, 0xb23a2c);
}

/** The bed under the window: a kerb of fieldstones round turned earth, flowers in it and a clipped bush at each end. */
function bed(b: Blocks, H: HouseMats): void {
  const rng = mulberry(731), { half, deep } = BED;
  for (const s of [-0.5, 0.5]) {
    const earth = b.mesh(soil(half * 0.56, rng), H.dressed);
    earth.scale.set(1, 1, 0.62);
    earth.position.set(s * half * 0.95, 0.06, -0.02);
    earth.castShadow = false;
  }
  for (let k = 0; k < 13; k++) {
    const x = -half - 0.04 + k * (half * 2 + 0.08) / 12, stone = b.mesh(shapes.icosahedron(0.1, 1), H.dressed, [0x8f8778, 0xa1937c, 0x7f7b72, 0xac9c84][Math.floor(rng() * 4)]);
    stone.position.set(x, 0.04, deep / 2 + 0.06 - Math.abs(x) ** 3 * 0.07);
    stone.scale.set(0.95 + rng() * 0.3, 0.75 + rng() * 0.25, 0.75);
    stone.rotation.y = rng() * 6;
  }
  const grown = b.mesh(flowers({ count: 13, half: half * 0.72, deep: 0.26, size: 1.7 }, rng), H.dressed);
  grown.position.set(0, 0.07, 0.02);
  for (const s of [-1, 1]) {
    const grown = b.mesh(bush(0.26, rng), H.dressed);
    grown.position.set(s * (half - 0.08), 0.25, -0.03);
  }
}
