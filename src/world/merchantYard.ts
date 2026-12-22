// Before Odo's shop (`merchantHouse.ts`): a counter of goods under each awning, crates and sacks by the corner, the cart
// being loaded from the hoist, and his sign on a post by the path, a pair of scales. In the cottage's own frame, clear
// of its door and the path from it (`yardKit.ts`).
import { Vec2, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import type { Cottage } from '../data/village';
import type { Obstacle } from '../types';
import { mulberry } from '../util';
import { shaded, type Blocks, type HouseMats, type OutsideMats } from './houseKit';
import { AWNING, HOIST, crate } from './merchantHouse';
import type { Seat } from './seats';
import { COTTAGE } from './villagePlan';
import { Yard, cask, type Worn } from './yardKit';

const COUNTER = { z: 2.95, wide: 1.8, deep: 0.62, high: 0.78 };
const SIGN = { x: -3.15, z: 4.35, turn: 0.25, high: 2.35, r: 0.44 };
const CART = { x: COTTAGE.w / 2 + HOIST.out + 0.05, z: 0.1, turn: 0 };
const OAK = 0x7a5432, DARK = 0x54381f, GOLD = 0xe0ad45, ROPE = 0xb79a68, SACK = [0xb59c6c, 0xa68c5e, 0xc0a87a];

/** the ground trodden bare before the counters, round the sign, and where the cart is loaded */
export const MERCHANT_WORN: readonly Worn[] = [
  [-AWNING.x, 3.4, 1.15], [AWNING.x, 3.4, 1.15], [0, 3.4, 1.0], [SIGN.x, SIGN.z, 0.45], [CART.x, 0.3, 1.0],
];

/** The shop's front built into `scene` before cottage `c`; it seats nobody. */
export function merchantYard(scene: Node, c: Cottage, M: OutsideMats, obstacles: Obstacle[]): Seat[] {
  const yard = new Yard(scene, c, obstacles), H = M.house;
  yard.stand('shop counter', { x: -AWNING.x, z: COUNTER.z, turn: 0 }, (b) => { counter(b, H); greens(b, H); });
  yard.stand('shop counter', { x: AWNING.x, z: COUNTER.z, turn: 0 }, (b) => { counter(b, H); wares(b, H); });
  for (const s of [-1, 1]) for (const e of [-1, 1]) {
    yard.stand('awning post', { x: s * AWNING.x + e * (AWNING.wide / 2 - 0.05), z: COTTAGE.d / 2 + AWNING.out - 0.05, turn: 0 },
      (b) => b.box(0.07, AWNING.foot - 0.03, 0.07, 0, 0, 0, H.dressed, DARK));
  }
  yard.stand('shop crates', { x: 3.5, z: 2.3, turn: 0.2 }, (b) => {
    crate(b, H, 0.62, 0.55);
    crate(b.at(0.03, 0.55, -0.02, 0.35), H, 0.44, 0.4);
    sack(b, H, -0.02, 0, 0.55, 0.24, 1);
  });
  yard.stand('shop cask', { x: -3.45, z: 2.45, turn: 0.4 }, (b) => cask(b, H, 0.29, 0.78, 21));
  yard.stand('shop sign', SIGN, (b) => scales(b, M));
  yard.stand('shop cart', CART, (b) => cart(b, M));
  return [];
}

/** A counter: a top sloped to the front on four legs, a cloth hung before it. */
function counter(b: Blocks, H: HouseMats): void {
  const { wide, deep, high } = COUNTER;
  const top = b.box(wide, 0.05, deep, 0, high - 0.05, 0, H.dressed, OAK);
  top.rotation.x = 0.1;
  for (const s of [-1, 1]) for (const e of [-1, 1]) b.trim(0.07, high - 0.05, 0.07, s * (wide / 2 - 0.08), 0, e * (deep / 2 - 0.07), H.dressed, DARK);
  b.trim(wide - 0.06, 0.42, 0.02, 0, high - 0.5, deep / 2 - 0.01, H.dressed, shaded(0x2c6a6c, -0.21, 0.1, 0.3));
  b.trim(wide - 0.06, 0.04, 0.026, 0, high - 0.47, deep / 2 - 0.01, H.dressed, GOLD);
}

/** A shallow tray at x on the counter, `wide` across, heaped with round things of `tones`. */
function tray(b: Blocks, H: HouseMats, x: number, wide: number, r: number, tones: readonly number[], seed: number): void {
  const t = b.at(x, COUNTER.high + 0.005, 0), rng = mulberry(seed), deep = 0.46;
  t.g.rotation.x = 0.1;
  t.trim(wide, 0.02, deep, 0, 0, 0, H.dressed, 0x4a3420);
  for (const s of [-1, 1]) {
    t.trim(0.025, 0.11, deep, s * wide / 2, 0, 0, H.dressed, 0xa5794a);
    t.trim(wide + 0.02, 0.11, 0.025, 0, 0, s * deep / 2, H.dressed, 0x94693e);
  }
  const across = Math.floor((wide - 0.04) / (r * 1.9)), back = Math.floor((deep - 0.04) / (r * 1.9));
  for (let i = 0; i < across; i++) for (let k = 0; k < back; k++) {
    const tone = tones[Math.floor(rng() * tones.length)];
    const one = t.mesh(shapes.icosahedron(r * (0.9 + rng() * 0.2), 1), H.dressed, shaded(tone, -r, r * 0.6, 0.45));
    one.position.set((i - (across - 1) / 2) * r * 1.9 + (rng() - 0.5) * 0.02, 0.07 + rng() * 0.05, (k - (back - 1) / 2) * r * 1.9);
    one.rotation.set(rng() * 3, rng() * 3, 0);
    one.castShadow = false;
  }
}

/** The greengrocer's side: apples, cabbages, pumpkins. */
function greens(b: Blocks, H: HouseMats): void {
  tray(b, H, -0.58, 0.52, 0.05, [0xb8322a, 0xc4482e, 0xc9a63a], 1);
  tray(b, H, 0.0, 0.54, 0.09, [0x7fa24a, 0x6d9440, 0x93b45c], 2);
  tray(b, H, 0.59, 0.52, 0.095, [0xcf7a2a, 0xd98a34, 0xbf6a22], 3);
}

/** The pedlar's side: rolled cloth, pots, and a chest's worth of brass. */
function wares(b: Blocks, H: HouseMats): void {
  const on = b.at(0, COUNTER.high + 0.02, 0);
  on.g.rotation.x = 0.1;
  const rolls = [0x7a2e54, 0x2f5f8a, 0xb0872e, 0x3f7a4c, 0x9a3a2c];
  rolls.forEach((tone, k) => {
    const row = k < 3 ? 0 : 1;
    const roll = on.mesh(shapes.cylinder(0.065, 0.065, 0.5, 10).rotateX(Math.PI / 2), H.dressed, tone);
    roll.position.set(-0.78 + (row ? k - 2.5 : k) * 0.135, 0.065 + row * 0.115, 0);
    roll.castShadow = false;
  });
  const pot: [number, number][] = [[0.001, 0], [0.07, 0], [0.115, 0.1], [0.09, 0.2], [0.055, 0.24], [0.075, 0.29], [0.05, 0.28], [0.001, 0.2]];
  [[-0.14, 0.1, 0xa8553a, 1], [0.12, -0.08, 0x3a6f86, 1.15], [0.16, 0.15, 0xc79a52, 0.75]].forEach(([x, z, tone, size]) => {
    const one = on.mesh(shapes.lathe(pot.map(([r, y]) => new Vec2(r * size, y * size)), 12), H.dressed, tone);
    one.position.set(x, 0, z);
    one.castShadow = false;
  });
  tray(b, H, 0.62, 0.44, 0.045, [GOLD, 0xc9853a, 0xe8c878], 4);
}

/** A sack `r` round standing on the ground at (x, y, z), tied at its neck. */
function sack(b: Blocks, H: HouseMats, x: number, y: number, z: number, r: number, seed: number): void {
  const outline: [number, number][] = [[0.001, 0], [0.86, 0], [1, 0.5], [0.92, 1.2], [0.55, 1.65], [0.24, 1.8], [0.4, 2.1], [0.001, 2.04]];
  const body = b.mesh(shapes.lathe(outline.map(([a, up]) => new Vec2(a * r, up * r)), 10), H.dressed, shaded(SACK[seed % 3], 0, r * 1.4, 0.35));
  body.position.set(x, y, z);
  body.rotation.y = seed;
  const tie = b.mesh(shapes.cylinder(r * 0.28, r * 0.28, 0.03, 10), H.dressed, ROPE);
  tie.position.set(x, y + r * 1.8, z);
  tie.castShadow = false;
}

/** The sign: a pair of gilt scales on a teal board, hung from a post's arm. */
function scales(b: Blocks, M: OutsideMats): void {
  const H = M.house, { high, r } = SIGN, y = high - 0.72, x = 0.56;
  b.box(0.11, high, 0.11, 0, 0, 0, H.dressed, DARK);
  b.trim(0.17, 0.05, 0.17, 0, high, 0, H.dressed, OAK);
  b.box(1.0, 0.09, 0.09, 0.42, high - 0.22, 0, H.dressed, DARK);
  const brace = b.trim(0.06, 0.5, 0.06, 0, 0, 0, H.dressed, DARK);
  brace.position.set(0.2, high - 0.36, 0);
  brace.rotation.z = -0.8;
  for (const s of [-1, 1]) b.trim(0.02, 0.1, 0.02, x + s * 0.2, high - 0.32, 0, M.doorIron);
  const disc = (radius: number, thick: number, tone: number): void => {
    const mesh = b.mesh(shapes.cylinder(radius, radius, thick, 24).rotateX(Math.PI / 2), H.dressed, tone);
    mesh.position.set(x, y, 0);
    if (radius < r) mesh.castShadow = false;
  };
  disc(r, 0.05, GOLD);
  disc(r - 0.05, 0.062, 0x1f4f52);
  for (const face of [0, Math.PI]) {
    const on = b.at(x, y, 0, face), z = 0.037;
    on.trim(0.035, 0.5, 0.02, 0, -0.25, z, H.dressed, GOLD);
    on.trim(0.26, 0.035, 0.02, 0, -0.27, z, H.dressed, GOLD);
    on.trim(0.52, 0.035, 0.02, 0, 0.16, z, H.dressed, GOLD);
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) {
        const chain = on.trim(0.014, 0.24, 0.012, 0, 0, z, H.dressed, GOLD);
        chain.position.set(s * 0.235 + e * 0.038, 0.05, z);
        chain.rotation.z = e * 0.32;
      }
      const pan = on.mesh(shapes.circle(0.09, 14, Math.PI, Math.PI), H.dressed, GOLD);
      pan.position.set(s * 0.235, -0.06, z + 0.004);
      pan.castShadow = false;
    }
  }
}

/** A handcart on two spoked wheels, its shafts out toward the front, sacks and a crate aboard. */
function cart(b: Blocks, M: OutsideMats): void {
  const H = M.house, bed = 0.52, wide = 0.86, long = 1.35;
  b.box(wide, 0.06, long, 0, bed, 0, H.dressed, OAK);
  for (const s of [-1, 1]) {
    b.box(0.04, 0.24, long, s * wide / 2, bed + 0.02, 0, H.dressed, 0x2c6a6c);
    b.box(0.06, 0.06, 0.95, s * (wide / 2 - 0.08), bed - 0.03, long / 2 + 0.42, H.dressed, DARK);
    b.trim(0.05, bed, 0.05, s * (wide / 2 - 0.08), 0, long / 2 - 0.05, H.dressed, DARK);
    wheel(b.at(s * (wide / 2 + 0.09), 0.4, -0.12, Math.PI / 2), H, 0.4);
  }
  b.trim(wide, 0.24, 0.04, 0, bed + 0.02, -long / 2, H.dressed, 0x2c6a6c);
  b.trim(wide + 0.24, 0.05, 0.05, 0, 0.375, -0.12, H.dressed, DARK);
  sack(b, H, -0.18, bed + 0.06, -0.42, 0.2, 2);
  sack(b, H, 0.2, bed + 0.06, -0.38, 0.21, 0);
}

/** A wheel `r` round, its axle along `b`'s z: a rim of felloes in an iron tyre, a nave and eight spokes. */
function wheel(b: Blocks, H: HouseMats, r: number): void {
  const ring = (inner: number, outer: number, thick: number, tone: number): void => {
    const outline = [[inner, -thick], [outer, -thick], [outer, thick], [inner, thick], [inner, -thick]].map(([a, y]) => new Vec2(a, y));
    b.mesh(shapes.lathe(outline, 20).rotateX(Math.PI / 2), H.dressed, tone);
  };
  ring(r - 0.07, r - 0.012, 0.028, OAK);
  ring(r - 0.014, r, 0.032, 0x35322f);
  ring(0.001, 0.07, 0.06, DARK);
  for (let k = 0; k < 4; k++) {
    const spoke = b.trim(0.035, (r - 0.05) * 2, 0.03, 0, 0, 0, H.dressed, OAK);
    spoke.position.y = 0;
    spoke.rotation.z = k * Math.PI / 4;
  }
}

