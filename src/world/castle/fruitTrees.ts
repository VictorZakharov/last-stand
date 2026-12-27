// The castle's trees one can stand under: the garden's in blossom and the orchard's in leaf, their apples on them.
import { Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Node } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { walkedPast } from '../solids';
import { Planting, type GreenMats } from './greenery';
import { fine } from './joinery';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { bent } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** What a tree bears: the colours of its flowers or leaves, how big each is (m) and how many a bough's cloud has, and whether
 *  there's fruit among them. */
interface Crown { name: string; leaves: readonly number[]; leaf: number; thick: number; fruit: boolean }
export const BLOSSOMING: Crown = { name: 'blossom tree', leaves: [0xf3b9c8, 0xf1b0c2, 0xf6c3cf, 0xf8cfd9], leaf: 0.25, thick: 235, fruit: false };
export const APPLES: Crown = { name: 'apple tree', leaves: [0xcdb56a, 0xb8a45a, 0xdcc47c, 0xa59450], leaf: 0.36, thick: 150, fruit: true };

/** Apples hung about a tree's `crowns`, and a few come down. */
function apples(trunk: Node, mats: CastleMats, crowns: readonly (readonly [Vec3, number])[], rng: () => number): void {
  const apple = (x: number, y: number, z: number): void => {
    fine(add(trunk, shapes.sphere(0.042, 8, 6).scale(1, 0.9, 1), rng() > 0.3 ? mats.red : mats.lime, x, y, z));
  };
  for (const [{ x, y, z }, r] of crowns) {
    for (let k = 0; k < 5; k++) {
      const way = rng() * TAU, out = r * (0.85 + rng() * 0.25);
      apple(x + Math.sin(way) * out, y - r * (0.1 + rng() * 0.45), z + Math.cos(way) * out);
    }
  }
  for (let k = 0; k < 9; k++) {
    const way = rng() * TAU, out = 0.6 + rng() * 1.5;
    apple(Math.sin(way) * out, 0.035, Math.cos(way) * out);
  }
}

/** A fruit tree: a forked trunk with its boughs under clouds of flowers or leaves, and what's fallen of it round its foot. */
export function* fruitTree(yard: Yard, green: GreenMats, x: number, z: number, seed: number, { name, leaves, leaf, thick, fruit }: Crown): Generator<void> {
  const { mats, obstacles } = yard;
  const rng = mulberry(seed);
  const trunk = at(yard, name, x, z);
  const fork = V(0.12 * (rng() - 0.5), 1.5, 0.12 * (rng() - 0.5));
  add(trunk, shapes.lathe([[0.34, 0], [0.24, 0.08], [0.19, 0.3], [0.155, 0.9], [0.14, 1.35], [0.15, 1.58]].map(([r, y]) => new Vec2(r, y)), 11), mats.bark, 0, 0, 0);
  for (let k = 0; k < 5; k++) {
    const way = (TAU * k) / 5 + rng() * 0.5;
    bent(trunk, [V(Math.sin(way) * 0.1, 0.24, Math.cos(way) * 0.1), V(Math.sin(way) * 0.26, 0.09, Math.cos(way) * 0.26), V(Math.sin(way) * 0.5, -0.03,
      Math.cos(way) * 0.5)], 0.06, mats.bark, 6, 6);
  }
  const crowns: [Vec3, number][] = [];
  for (let k = 0; k < 13; k++) {
    if (k % 4 === 0) yield;
    const way = k * 2.4 + rng() * 0.5, tier = k % 4;
    const out = (0.75 + rng() * 0.95) * (1.08 - tier * 0.2), up = 2.35 + tier * 0.4 + rng() * 0.35;
    const tip = V(Math.sin(way) * out, up, Math.cos(way) * out);
    const mid = fork.clone().lerp(tip, 0.45).add(V(Math.sin(way + 1) * 0.12, -0.08, Math.cos(way + 1) * 0.12));
    // (a tree in flower's boughs in a paler bark: through its petals the dark one read as holes)
    bent(trunk, [fork.clone().add(V(0, -0.1, 0)), mid, tip], 0.058, fruit ? mats.bark : mats.timber, 7, 6);
    for (const turn of [-0.7, 0.8]) {
      const twig = tip.clone().add(V(Math.sin(way + turn) * 0.5, 0.3, Math.cos(way + turn) * 0.5));
      fine(pole(trunk, mid, twig, 0.02, fruit ? mats.bark : mats.timber, 5));
    }
    crowns.push([tip, 0.5 + rng() * 0.26]);
  }
  crowns.push([V(0.1, 3.85, 0), 0.7]);
  walkedPast(trunk);
  obstacles.push({ x, z, r: 0.24, h: 3 });
  const planting = new Planting(seed);
  for (const [{ x: cx, y: cy, z: cz }, r] of crowns) {
    const count = Math.round(thick * r);
    for (let k = 0; k < count; k++) {
      const up = 1 - 2 * ((k + 0.5) / count), way = k * 2.39996 + seed, flat = Math.sqrt(1 - up * up);
      const out = r * (0.62 + rng() * 0.62);
      planting.sheaf(cx + Math.sin(way) * flat * out, cy + up * out * 0.74, cz + Math.cos(way) * flat * out, leaf * (1 + rng() * 0.32),
        leaves[(k * 5 + (up < -0.3 ? 1 : 0)) % 4], [cx * 0.6, cy - 0.35, cz * 0.6]);
    }
  }
  if (fruit) apples(trunk, mats, crowns, rng);
  // (petals on the grass under it)
  else for (let k = 0; k < 90; k++) {
    const way = rng() * TAU, out = 0.4 + Math.sqrt(rng()) * 1.9;
    planting.flower(Math.sin(way) * out, 0.025, Math.cos(way) * out, 0.055, leaves[k % 4], rng() * 0.5, way);
  }
  yield* planting.steps(trunk, fruit ? green : { ...green, tuft: green.blossom });
  // (its shade: the bake takes it as drawn whole, and the frame never draws it)
  for (const [{ x: cx, y: cy, z: cz }, r] of crowns) {
    const shade = add(trunk, shapes.icosahedron(r * 0.86, 1).scale(1, 0.74, 1), mats.bark, cx, cy, cz);
    shade.name = 'crown shade';
    shade.visible = false;
  }
}
