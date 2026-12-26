// The garden's roses and its blossom trees (garden.ts sets them out): standards on their stakes, arches grown over a
// trellis, climbers up the castle's wall, and an urn's or a tub's ball of flowers.
import { ARCHES } from '../../data/castleGarden';
import { byWall, POSTERN, WALLS } from '../../data/castlePlan';
import { Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { walkedPast } from '../solids';
import type { Planting } from './greenery';
import { board, fine, framed, turned } from './joinery';
import { add, at, pole, type Yard } from './kit';
import { bent } from './wares';

export const ROSE = 0xc22742, BLUSH = 0xf0a6b4;
const DARK_LEAF = 0x55793f, LEAF = 0x648a45;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A ball of leaves with roses all over it. */
export function bush(planting: Planting, x: number, y: number, z: number, r: number, leaves: number, flowers: number, colour: number,
  rng: () => number, bloom = 0.17): void {
  for (let k = 0; k < leaves + flowers; k++) {
    const up = 1 - 2 * ((k + 0.5) / (leaves + flowers)), way = k * 2.39996;
    const flat = Math.sqrt(1 - up * up);
    const [dx, dz] = [Math.sin(way) * flat, Math.cos(way) * flat];
    if (k % Math.round((leaves + flowers) / flowers) === 0) {
      planting.rose(x + dx * r * 1.02, y + up * r * 0.98, z + dz * r * 1.02, bloom * (0.45 + rng() * 0.65), colour, Math.acos(up), Math.atan2(dx, dz));
      continue;
    }
    // (its leaves in small sprays: in ones as wide as the bush, each leaf was a smear)
    for (let spray = 0; spray < 2; spray++) {
      const [turn, off] = [way + spray * 1.1, 0.55 + 0.4 * rng()];
      planting.sheaf(x + Math.sin(turn) * flat * r * off, y + up * r * off, z + Math.cos(turn) * flat * r * off, 0.15 + r * 0.2,
        (k + spray) % 3 ? DARK_LEAF : LEAF, [x, y - r * 0.3, z]);
    }
  }
}

/** Roses as a cane bears them: one full blown, others by it half open and in bud, `turn` (rad) the way they face. */
function truss(planting: Planting, at: Vec3, size: number, colour: number, turn: number, rng: () => number): void {
  planting.rose(at.x, at.y, at.z, size, colour, 1.15, turn);
  const more = Math.floor(rng() * 3.4);
  for (let k = 0; k < more; k++) {
    const [way, off] = [rng() * TAU, size * (0.7 + rng() * 0.45)];
    const aside = Math.cos(way) * off;
    planting.rose(at.x + Math.cos(turn) * aside, at.y + Math.sin(way) * off, at.z - Math.sin(turn) * aside, size * (k ? 0.34 : 0.62), colour,
      0.8 + rng() * 0.8, turn + (rng() - 0.5));
  }
}

/** A rose grown up a stake to a ball of flowers, tied to it at three places. */
export function standardRose(yard: Yard, planting: Planting, x: number, z: number, rng: () => number): void {
  const { mats } = yard;
  const stem = at(yard, 'standard rose', x, z);
  bent(stem, [V(0.01, 0, 0.02), V(0.035, 0.45, 0.01), V(0, 0.95, 0.025), V(0.02, 1.4, 0)], 0.022, mats.bark, 8, 6);
  pole(stem, V(-0.04, 0, 0), V(-0.035, 1.5, 0), 0.016, mats.planks, 6);
  for (const y of [0.4, 0.85, 1.25]) fine(add(stem, shapes.torus(0.042, 0.006, 4, 9).rotateX(Math.PI / 2), mats.sack, -0.008, y, 0.008));
  walkedPast(stem);
  bush(planting, x, 1.64, z, 0.4, 46, 26, ROSE, rng, 0.19);
}

/** A rose arch over a way, its opening along x (`turn` 0) or along z: four squared posts on stone feet, three hoops, a
 *  lattice up either side, and what's grown over it. */
export function roseArch(yard: Yard, planting: Planting, x: number, z: number, turn: number, colour: number, rng: () => number): void {
  const { mats, obstacles } = yard;
  const node = at(yard, 'rose arch', x, z, turn);
  const { half } = ARCHES, spring = 1.75, deep = 0.34;
  for (const s of [-1, 1]) {
    for (const d of [-deep, deep]) {
      board(node, 0.16, 0.09, 0.16, s * half, 0, d, mats.trim, { ease: 0.02 });
      board(node, 0.066, spring - 0.08, 0.066, s * half, 0.08, d, mats.timber, { ease: 0.01 });
      const foot = V(s * half, 0, d).applyAxisAngle(V(0, 1, 0), turn);
      obstacles.push({ x: x + foot.x, z: z + foot.z, r: 0.14, h: 2.2 });
    }
    // (the lattice: laths crossing between the posts)
    for (let k = 0; k < 4; k++) {
      const y = 0.3 + k * 0.36;
      fine(pole(node, V(s * half, y, -deep), V(s * half, y + 0.36, deep), 0.011, mats.planks, 5));
      fine(pole(node, V(s * half + 0.012, y, deep), V(s * half + 0.012, y + 0.36, -deep), 0.011, mats.planks, 5));
    }
    for (const y of [0.24, spring - 0.08]) board(node, 0.04, 0.045, deep * 2 - 0.06, s * half, y, 0, mats.timber, { ease: 0.007 });
    for (const d of [-deep, deep]) fine(turned(framed(node, s * (half + 0.055), spring - 0.02, d), 'knob', 0.03, 0.05, 0, 0, 0, mats.timber,
      7)).rotation.z = -s * Math.PI / 2;
  }
  for (const d of [-deep, 0, deep]) add(node, shapes.torus(half, d ? 0.033 : 0.018, 6, 26, Math.PI), mats.timber, 0, spring, d);
  for (let k = 1; k < 13; k++) {
    const angle = (Math.PI * k) / 13;
    fine(pole(node, V(Math.cos(angle) * half, spring + Math.sin(angle) * half, -deep), V(Math.cos(angle) * half, spring + Math.sin(angle) * half, deep),
      0.012, mats.planks, 5));
  }
  walkedPast(node);
  // --- what's grown over it, thinning down the posts: the canes, their leaves, their roses ---
  for (const s of [-1, 1]) for (const d of [-0.24, 0.05, 0.28]) {
    const cane = Array.from({ length: 9 }, (_, k) => {
      const y = (k / 8) * (spring + 0.9), past = Math.max(0, y - spring) / half;
      return V(s * (Math.cos(past) * half + 0.035 * Math.sin(k * 1.9 + d * 9)), y > spring ? spring + Math.sin(past) * half : y, d + 0.07 * Math.sin(k * 1.3 + d * 20));
    });
    fine(bent(node, cane, 0.012, mats.bark, 14, 5));
  }
  const grown = 215, long = Math.PI * half + spring * 2;
  const out = new Vec3();
  for (let k = 0; k < grown * 2; k++) {
    // (its roses where they came, not a pace apart)
    if (k % 3 === 0 && rng() < 0.52) continue;
    const along = k % 3 ? ((k * 0.61803) % 1) * long : rng() * long;
    const side = along < spring ? 1 : along > long - spring ? -1 : 0;
    const angle = side ? 0 : ((along - spring) / (Math.PI * half)) * Math.PI;
    const r = half + (rng() - 0.45) * (k % 3 ? 0.2 : 0.1);
    if (side) out.set(side * r, side > 0 ? along : long - along, 0);
    else out.set(Math.cos(angle) * r, spring + Math.sin(angle) * r, 0);
    if (side && rng() > 0.42 + 0.58 * (out.y / spring)) continue;
    // (its leaves thick on both faces, over the hoops, and its roses set in them)
    if (k % 3) out.z = rng() < 0.62 ? Math.sign(rng() - 0.5) * (deep + 0.02 + rng() * 0.07) : (rng() - 0.5) * 2 * deep;
    const up = out.y;
    out.applyAxisAngle(V(0, 1, 0), turn);
    if (k % 3) planting.tuft(x + out.x, up, z + out.z, 0.36, k % 4 ? DARK_LEAF : LEAF, true);
    else {
      const way = turn + ((k / 3) % 2 ? 0 : Math.PI);
      const front = deep + 0.12 + rng() * 0.03;
      truss(planting, V(x + out.x + Math.sin(way) * front, up, z + out.z + Math.cos(way) * front), 0.1 + rng() ** 2 * 0.1, colour, way, rng);
    }
  }
}

/** Climbing roses up the castle's wall, either side of the postern, their canes fanned out over it. */
export function climbers(yard: Yard, planting: Planting, rng: () => number): void {
  for (const [off, wide, high] of [[-7.4, 1.6, 3.9], [-4.6, 1.25, 3.3], [4.7, 1.25, 3.5], [7.6, 1.5, 4.1]]) {
    // (its frame: on the wall's outer face, +z out of it)
    const { x, z, turn } = byWall(POSTERN.nth, POSTERN.along + off, -WALLS.thick / 2 - 0.05);
    const [root, face] = [at(yard, 'climbing rose', x, z, turn + Math.PI), turn + Math.PI];
    const [outX, outZ] = [Math.sin(face), Math.cos(face)];
    for (let k = -2; k <= 2; k++) {
      const lean = (k / 2) * wide * 0.75;
      fine(bent(root, [V(k * 0.05, 0, 0.05), V(lean * 0.3, high * 0.3, 0.03), V(lean * 0.85, high * 0.62, 0.05), V(lean, high * 0.92, 0.03)], 0.02,
        yard.mats.bark, 10, 5));
    }
    walkedPast(root);
    for (let k = 0; k < 240; k++) {
      const up = rng() ** 0.8, spread = wide * (0.25 + 0.75 * Math.sin(Math.min(1, up * 1.35) * Math.PI * 0.62));
      const [out, aside] = [0.05 + rng() * 0.14, (rng() + rng() - 1) * spread];
      const spot: [number, number, number] = [x + outX * out - outZ * aside, 0.15 + up * high, z + outZ * out + outX * aside];
      if (k % 4) planting.tuft(...spot, 0.42, k % 5 ? DARK_LEAF : LEAF);
      else if (k % 12) truss(planting, V(spot[0] + outX * 0.14, spot[1], spot[2] + outZ * 0.14), 0.1 + rng() ** 2 * 0.09, k % 8 ? ROSE : BLUSH, face, rng);
    }
  }
}
