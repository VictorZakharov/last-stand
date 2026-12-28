// What the treasury holds (smallRooms.ts): the coin and what it's weighed on, bars and bags of it, the castle's plate on its
// shelves, a strongbox open on what's in it, and the iron gate it's all behind. A room of shut boxes and files read as one
// more clerk's office: what's kept here has to be seen.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { rack, stoodDish } from './casework';
import { chestLid } from './furniture';
import { board, fine, framed, frieze, SECTIONS, stud, trim, type Paint } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { sack } from './stores';
import { bent, casket, CUP, jug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a coin (m) */
const COIN = { r: 0.0145, thick: 0.004 };

/** Coin counted into stacks about (x, z), `count` of them, some spilt. */
export function coins(node: Node, mats: CastleMats, x: number, y: number, z: number, count: number): void {
  for (let k = 0; k < count; k++) {
    const high = 0.018 + ((k * 7) % 5) * 0.011;
    fine(drum(node, COIN.r, COIN.r, high, x + (k % 4) * 0.036, y, z + Math.floor(k / 4) * 0.037, k % 5 === 3 ? mats.steel : mats.wornGold, 12));
  }
  for (let k = 0; k < 6; k++) {
    fine(drum(node, COIN.r, COIN.r, COIN.thick, x + 0.17 + Math.cos(k * 2.4) * 0.012 * k, y, z + Math.sin(k * 2.4) * 0.012 * k, mats.wornGold, 12));
  }
}

/** The scales the coin is weighed on: a post, a beam, two pans on their cords. */
export function scales(node: Node, mats: CastleMats, x: number, y: number, z: number): void {
  const stand = framed(node, x, y, z, 0.25);
  board(stand, 0.24, 0.03, 0.12, 0, 0, 0, mats.timber);
  pole(stand, V(0, 0.03, 0), V(0, 0.36, 0), 0.008, mats.wornGold, 8);
  fine(add(stand, shapes.sphere(0.014, 9, 6), mats.wornGold, 0, 0.37, 0));
  pole(stand, V(-0.17, 0.35, 0), V(0.17, 0.33, 0), 0.0055, mats.wornGold, 7);
  for (const side of [-1, 1]) {
    const [px, top] = [side * 0.17, 0.34 - side * 0.01];
    const low = top - 0.2;
    for (let k = 0; k < 3; k++) {
      const angle = k * 2.094 + 0.4;
      fine(pole(stand, V(px, top, 0), V(px + Math.cos(angle) * 0.058, low + 0.012, Math.sin(angle) * 0.058), 0.0012, mats.sack, 3));
    }
    vessel(stand, [[0, 0], [0.035, 0.002], [0.062, 0.013], [0.06, 0.015], [0.033, 0.005], [0, 0.003]], px, low, 0, mats.wornGold, 18);
  }
}

/** Bars laid in a pyramid, three at its foot, their ends out. */
function bars(node: Node, x: number, y: number, z: number, metal: Paint): void {
  for (let row = 0; row < 3; row++) {
    for (let k = 0; k < 3 - row; k++) {
      board(node, 0.078, 0.042, 0.23, x + (k - (2 - row) / 2) * 0.084, y + row * 0.043, z, metal, { ease: 0.012 });
    }
  }
}

/** a standing cup with its lid on: rings, out and up (m) */
const STANDING_CUP = [[0.055, 0], [0.058, 0.012], [0.024, 0.03], [0.013, 0.055], [0.024, 0.075], [0.013, 0.095], [0.044, 0.13], [0.066, 0.17], [0.068, 0.22],
  [0.072, 0.226], [0.045, 0.255], [0.012, 0.27], [0.018, 0.29], [0, 0.31]] as const;

/** The treasury's shelves, from the foot: caskets and bags of coin, bars, the cups and ewers, the great dishes. */
export function strongShelves(node: Node, mats: CastleMats): void {
  const spots = [-1.23, -0.74, -0.25, 0.25, 0.74, 1.23];
  rack(node, mats, 3.0, 0.42, [0.3, 0.8, 1.26, 1.74], (y, shelf) => {
    for (const [k, x] of spots.entries()) {
      if (shelf === 0) {
        if (k % 2) {
          for (const [dx, dz, size] of [[-0.11, 0.18, 0.5], [0.1, 0.24, 0.44]]) sack(node, mats, x + dx, y, dz, size);
        } else casket(node, mats, 0.42, 0.29, 0.28, x, y, 0.21, 0);
      } else if (shelf === 1) {
        if (k === 2) coins(node, mats, x - 0.12, y, 0.12, 16);
        else bars(node, x, y, 0.215, k === 1 || k === 4 ? mats.wornGold : mats.steel);
      } else if (shelf === 2) {
        if (k % 3 === 1) jug(node, x, y, 0.2, k > 2 ? mats.pewter : mats.wornGold, 0.8, 1.15);
        else {
          vessel(node, STANDING_CUP, x - 0.05, y, 0.17, k % 2 ? mats.wornGold : mats.pewter, 18);
          vessel(node, CUP, x + 0.1, y, 0.25, mats.wornGold, 12);
        }
      } else {
        stoodDish(node, mats, x, y, 0.1, k % 2 ? mats.pewter : mats.wornGold, k % 2 ? 1.35 : 1.6);
      }
    }
  });
}

/** A strongbox standing open, its lid thrown back, `wide` along x and its front to +z: full to its rim with coin. */
export function openCoffer(node: Node, mats: CastleMats, wide: number): void {
  const [deep, high] = [0.5, 0.42];
  trim(node, SECTIONS.foot, wide - 0.03, deep - 0.03, 0.026, 0.07, 0, 0, -deep / 2 + 0.015, mats.timber, false);
  board(node, wide - 0.03, 0.31, deep - 0.03, 0, 0.03, 0, mats.planks);
  for (const side of [-1, 1]) {
    board(node, wide - 0.03, 0.1, 0.03, 0, 0.33, side * (deep / 2 - 0.03), mats.planks);
    board(node, 0.03, 0.1, deep - 0.09, side * (wide / 2 - 0.03), 0.33, 0, mats.planks);
    fine(board(node, 0.045, high - 0.05, 0.01, side * wide * 0.27, 0.05, deep / 2 - 0.011, mats.iron));
    for (const y of [0.09, 0.19, 0.29, 0.38]) stud(node, side * wide * 0.27, y, deep / 2 - 0.006, 0.009, mats.gold);
  }
  frieze(node, mats, 'braid', wide - 0.06, 0.04, 0, high - 0.03, deep / 2 - 0.015);
  fine(board(node, 0.12, 0.13, 0.012, 0, 0.28, deep / 2 - 0.006, mats.gold));
  // --- the coin, heaped: a mound with coins lying on it as they fell ---
  // (dark under them, so it's coins that are seen: gold under gold was one flat sheet)
  const [across, up, along] = [wide / 2 - 0.05, 0.2, deep / 2 - 0.05];
  board(node, wide - 0.07, 0.035, deep - 0.09, 0, 0.325, 0, mats.leather, { ease: 0.004 });
  add(node, shapes.sphere(1, 20, 8, 0, TAU, 0, Math.PI / 2).scale(across * 0.96, up * 0.95, along * 0.96), mats.leather, 0, 0.335, 0);
  const rng = mulberry(61);
  for (let k = 0; k < 250; k++) {
    const [out, way] = [Math.sqrt((k + rng()) / 250) * 0.98, k * 2.4 + rng() * 0.4];
    const [x, z] = [Math.cos(way) * out, Math.sin(way) * out];
    const coin = framed(node, x * across, Math.max(0.368, 0.34 + up * Math.sqrt(1 - out * out) + rng() * 0.012), z * along);
    // (each lies on the heap's slope, more or less)
    coin.rotation.set(z * 0.75 + (rng() - 0.5) * 0.7, 0, -x * 0.5 + (rng() - 0.5) * 0.7);
    fine(drum(coin, COIN.r * 1.8, COIN.r * 1.8, COIN.thick * 1.7, 0, 0, 0, k % 7 === 3 ? mats.steel : k % 3 ? mats.wornGold : mats.gold, 9));
  }
  vessel(node, STANDING_CUP, -wide * 0.22, 0.5, -0.02, mats.gold, 16).rotation.z = 0.35;
  casket(node, mats, 0.2, 0.12, 0.14, wide * 0.2, 0.48, 0.02, 0.5);
  // --- its lid, back on its hinges ---
  const hinge = framed(node, 0, high + 0.012, -deep / 2 + 0.012);
  hinge.rotation.x = -1.75;
  chestLid(framed(hinge, 0, -high - 0.012, deep / 2 - 0.012), mats, wide, deep, high);
}

/** One leaf of the treasury's iron gate, hinged at x 0 and `wide` toward +x: bars crossed and riveted, their tops to the arch. */
export function gateLeaf(node: Node, mats: CastleMats, wide: number, spring: number, toward: 1 | -1): void {
  const uprights = 5;
  const topAt = (share: number): number => spring + wide * Math.sqrt(Math.max(0, 1 - (1 - share) ** 2)) * 0.96;
  for (let k = 0; k < uprights; k++) {
    const share = k / (uprights - 1);
    board(node, 0.034, topAt(share) - 0.06, 0.02, toward * (0.02 + share * (wide - 0.04)), 0.06, 0, mats.cast, { ease: 0.004 });
  }
  // (the bar along its head, which its uprights end in)
  const head = Array.from({ length: 9 }, (_, k) => V(toward * (0.02 + (k / 8) * (wide - 0.04)), topAt((k / 8) ** 1.6) - 0.004, 0));
  head.forEach((spot, k) => { spot.x = toward * (0.02 + (k / 8) ** 1.6 * (wide - 0.04)); });
  bent(node, head, 0.02, mats.cast, 20, 7);
  for (const y of [0.24, 0.86, 1.48, 2.02]) {
    fine(board(node, wide, 0.034, 0.018, toward * wide / 2, y, 0.0185, mats.cast, { ease: 0.004 }));
    for (let k = 0; k < uprights; k++) stud(node, toward * (0.02 + (k / (uprights - 1)) * (wide - 0.04)), y + 0.017, 0.029, 0.011, mats.iron);
  }
  for (const y of [0.32, 1.92]) fine(drum(node, 0.022, 0.022, 0.12, toward * -0.012, y, 0, mats.iron, 9));
}
