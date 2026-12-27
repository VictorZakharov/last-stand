// The keep's cases against its walls (their frame: the wall's face at z = 0, the room to +z): the hall's sideboards, the
// kitchen's dresser and bread rack, the bookcases of the muniment room and the star room, and a desk of two pedestals.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { newOutline, sawnOut } from './eased';
import { crock, fruitBowl, loaf } from './food';
import { board, boss, crest, fine, framed, frieze, panel, pull, relief, SECTIONS, strap, trim, turned } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { overhead } from './overhead';
import { bent, CUP, dish, jug, mug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const HALF_PI = Math.PI / 2;

/** A dish stood on its rim against what's behind it, its face to +z. */
export function stoodDish(node: Node, mats: CastleMats, x: number, y: number, z: number, material: Parameters<typeof vessel>[5], size = 1.2): void {
  const one = framed(node, x, y + 0.124 * size, z);
  one.rotation.x = HALF_PI - 0.2;
  one.scale.setScalar(size);
  dish(one, mats, material);
}

/** A sideboard: carved doors between columns, a shelf over it with its pewter stood along, its top laid. */
export function sideboard(node: Node, mats: CastleMats, wide: number): void {
  const [inner, deep, high] = [wide - 0.06, 0.46, 0.88];
  board(node, inner, high - 0.08, deep, 0, 0.04, deep / 2, mats.timber);
  trim(node, SECTIONS.foot, inner, deep, 0.035, 0.11, 0, 0, 0, mats.timber);
  board(node, wide, 0.04, deep + 0.06, 0, high - 0.02, deep / 2 + 0.02, mats.planks);
  trim(node, SECTIONS.rail, wide - 0.03, deep + 0.03, 0.02, 0.04, 0, high - 0.024, 0, mats.timber);
  frieze(node, mats, 'vine', inner - 0.04, 0.1, 0, high - 0.095, deep);
  const doors = Math.max(2, Math.round(wide / 0.6));
  const each = (inner - 0.04) / doors;
  for (let k = 0; k < doors; k++) {
    const x = (k - (doors - 1) / 2) * each;
    panel(node, mats, k % 2 ? 'device' : 'tracery', each - 0.055, 0.6, x, 0.12, deep, { wide: 0.05, deep: 0.024 });
    pull(node, mats, x + (k % 2 ? -1 : 1) * (each / 2 - 0.055), 0.45, deep + 0.024, 0.02);
  }
  for (let k = 0; k <= doors; k++) turned(node, 'post', 0.03, 0.62, (k - doors / 2) * each, 0.115, deep + 0.016, mats.timber, 9);
  for (const side of [-1, 1]) relief(node, mats, 'lozenge', 0.36, 0.36, (side * inner) / 2, 0.42, deep / 2, { turn: side * HALF_PI });
  // --- the shelf over it, on two sawn cheeks, a crest between ---
  board(node, wide - 0.12, 0.62, 0.024, 0, high + 0.02, 0.014, mats.timber);
  frieze(node, mats, 'arcade', wide - 0.2, 0.12, 0, high + 0.11, 0.026);
  for (const side of [-1, 1]) {
    const cheek = newOutline();
    cheek.moveTo(0, 0);
    cheek.lineTo(0.24, 0);
    cheek.quadraticCurveTo(0.2, 0.16, 0.12, 0.22);
    cheek.quadraticCurveTo(0.1, 0.34, 0.2, 0.4);
    cheek.lineTo(0.2, 0.46);
    cheek.lineTo(0, 0.46);
    add(node, sawnOut(cheek, 0.034, 4), mats.timber, side * (wide / 2 - 0.08), high + 0.02, 0.01).rotation.y = -HALF_PI;
  }
  board(node, wide - 0.08, 0.03, 0.22, 0, high + 0.48, 0.12, mats.planks);
  pole(node, V(-wide / 2 + 0.1, high + 0.54, 0.2), V(wide / 2 - 0.1, high + 0.54, 0.2), 0.008, mats.gold, 6);
  crest(node, wide * 0.6, 0.2, 0.026, 0, high + 0.62, 0.014, mats.timber);
  boss(node, mats, 'star', 0.062, 0, high + 0.725, 0.027);
  const dishes = Math.floor((wide - 0.2) / 0.31);
  for (let k = 0; k < dishes; k++) stoodDish(node, mats, (k - (dishes - 1) / 2) * 0.31, high + 0.5, 0.09, mats.pewter, 1.05);
  fruitBowl(node, mats, 0, high + 0.02, 0.3);
  jug(node, -wide / 2 + 0.22, high + 0.02, 0.28, mats.pewter, 2.4, 1.1);
  jug(node, -wide / 2 + 0.46, high + 0.02, 0.34, mats.clay, 2.9);
  for (let k = 0; k < 4; k++) vessel(node, CUP, wide / 2 - 0.15 - k * 0.12, high + 0.02, 0.27 + (k % 2) * 0.11, mats.gold, 12);
}

/** The kitchen's dresser: a cupboard of linenfold doors under drawers, and over it three shelves of ware behind their rails. */
export function dresser(node: Node, mats: CastleMats, wide: number): void {
  const rng = mulberry(41);
  const [inner, deep, high] = [wide - 0.08, 0.42, 0.9];
  board(node, inner, high - 0.08, deep, 0, 0.04, deep / 2, mats.timber);
  trim(node, SECTIONS.foot, inner, deep, 0.035, 0.11, 0, 0, 0, mats.timber);
  board(node, wide, 0.045, deep + 0.08, 0, high - 0.02, deep / 2 + 0.03, mats.planks);
  const bays = 4;
  const each = inner / bays;
  for (let k = 0; k < bays; k++) {
    const x = (k - (bays - 1) / 2) * each;
    panel(node, mats, 'linen', each - 0.03, 0.52, x, 0.12, deep, { wide: 0.055, deep: 0.024 });
    pull(node, mats, x + (k % 2 ? -1 : 1) * (each / 2 - 0.05), 0.42, deep + 0.024, 0.02);
    strap(node, each * 0.4, x + (k % 2 ? 1 : -1) * (each / 2 - 0.02), 0.56, deep + 0.024, k % 2 ? -1 : 1, mats.iron);
    fine(board(node, each - 0.05, 0.17, 0.022, x, 0.675, deep + 0.01, mats.planks));
    for (const by of [-0.22, 0.22]) pull(node, mats, x + each * by, 0.775, deep + 0.021, 0.018);
  }
  // --- its rack ---
  const [from, head] = [high + 0.025, 2.26];
  board(node, inner - 0.04, head - from, 0.022, 0, from, 0.014, mats.planks);
  for (const side of [-1, 1]) {
    board(node, 0.04, head - from, 0.25, side * (inner / 2 - 0.02), from, 0.13, mats.timber);
    frieze(node, mats, 'braid', 0.21, 0.05, side * (inner / 2), head - 0.2, 0.13, { turn: side * HALF_PI });
  }
  board(node, 0.034, head - from, 0.22, 0, from, 0.12, mats.timber);
  trim(node, SECTIONS.cornice, inner, 0.255, 0.06, 0.11, 0, head - 0.03, 0, mats.timber);
  frieze(node, mats, 'vine', inner - 0.04, 0.085, 0, head - 0.085, 0.262);
  board(node, inner, 0.1, 0.018, 0, head - 0.135, 0.25, mats.timber);
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = 1.24 + shelf * 0.32;
    board(node, inner - 0.07, 0.028, 0.24, 0, y - 0.028, 0.13, mats.planks);
    fine(pole(node, V(-inner / 2 + 0.04, y + 0.05, 0.225), V(inner / 2 - 0.04, y + 0.05, 0.225), 0.007, mats.timber, 6));
    for (const half of [-1, 1]) {
      const at = (k: number, count: number): number => half * 0.05 + half * ((inner / 2 - 0.12) * (k + 0.5)) / count;
      if ((shelf + (half > 0 ? 1 : 0)) % 2) for (let k = 0; k < 5; k++) stoodDish(node, mats, at(k, 5), y, 0.1, k % 2 ? mats.pewter : mats.glazed, 0.98);
      else for (let k = 0; k < 6; k++) crock(node, mats, at(k, 6), y, 0.13, 0.07 + rng() * 0.03, 0.14 + rng() * 0.09, rng() > 0.5 ? mats.clay : mats.glazed,
        k % 3 ? 'cloth' : 'lid');
    }
  }
  for (let k = 0; k < 8; k++) {
    const x = (k - 3.5) * (inner / 8.4);
    bent(node, [V(x, 1.21, 0.2), V(x, 1.19, 0.215), V(x, 1.18, 0.2), V(x, 1.19, 0.19)], 0.004, mats.iron, 5, 4);
    const hung = framed(node, x, 1.128, 0.2);
    hung.rotation.z = HALF_PI * 0.9;
    mug(hung, -0.055, -0.05, 0, k % 2 ? mats.clay : mats.pewter);
  }
  crock(node, mats, -1.25, high + 0.025, 0.24, 0.13, 0.26, mats.clay, 'lid');
  crock(node, mats, -0.92, high + 0.025, 0.26, 0.1, 0.2, mats.glazed, 'cloth');
  fruitBowl(node, mats, -0.5, high + 0.025, 0.28, mats.glazed);
  jug(node, 0.2, high + 0.025, 0.24, mats.clay, 0.6, 1.2);
  jug(node, 0.46, high + 0.025, 0.3, mats.glazed, 2.2);
  loaf(node, mats, 0.92, high + 0.025, 0.26, 0.2);
  crock(node, mats, 1.3, high + 0.025, 0.24, 0.12, 0.3, mats.glazed, 'lid');
}

/** The bread's rack: three slatted shelves between sawn ends, the morning's loaves on them. */
export function breadRack(node: Node, mats: CastleMats, wide: number): void {
  const [deep, high] = [0.42, 1.42];
  for (const side of [-1, 1]) {
    for (const z of [0.05, deep - 0.03]) board(node, 0.055, high, 0.055, side * (wide / 2 - 0.03), 0, z, mats.timber);
    for (const y of [0.12, 0.98]) board(node, 0.03, 0.09, deep - 0.08, side * (wide / 2 - 0.03), y, deep / 2, mats.timber);
    relief(node, mats, 'lozenge', deep - 0.1, deep - 0.1, side * (wide / 2 - 0.045), 0.62, deep / 2, { turn: side * HALF_PI });
    board(node, 0.02, 0.4, deep - 0.09, side * (wide / 2 - 0.056), 0.42, deep / 2, mats.timber);
  }
  crest(node, wide - 0.1, 0.17, 0.028, 0, high - 0.05, 0.05, mats.timber);
  board(node, wide - 0.1, 0.09, 0.028, 0, high - 0.14, 0.05, mats.timber);
  for (let shelf = 0; shelf < 3; shelf++) {
    const y = 0.32 + shelf * 0.42;
    for (let k = 0; k < 4; k++) board(node, wide - 0.08, 0.022, 0.075, 0, y - 0.022, 0.08 + k * 0.095, mats.planks);
    fine(board(node, wide - 0.1, 0.05, 0.018, 0, y - 0.03, deep - 0.02, mats.timber));
    for (let k = 0; k < 6; k++) loaf(node, mats, (k - 2.5) * 0.325, y, 0.22, HALF_PI + ((k * 7) % 5 - 2) * 0.09, 0.98 + ((k * 3 + shelf) % 4) * 0.05);
  }
}

/** A bookcase: `count` shelves `step` apart from `low` up, carved pilasters at its ends, a cornice over it; its books are
 *  the room's (`shelfOfBooks`). Its shelves' tops are where the plain ones' were. */
export function bookcase(node: Node, mats: CastleMats, wide: number, low: number, step: number, count: number): void {
  const [deep, head] = [0.36, low + (count - 1) * step + 0.05];
  // (its back and all over its top shelf go with the ceiling: from above its books are what's seen of it)
  const over = overhead(node);
  board(over, wide, head - 0.02, 0.02, 0, 0.02, 0.012, mats.timber);
  for (let k = 0; k < count - 1; k++) {
    board(node, wide - 0.06, 0.05, deep - 0.03, 0, low + k * step, deep / 2 - 0.012, mats.beams);
    fine(frieze(node, mats, 'braid', wide - 0.1, 0.034, 0, low + k * step + 0.025, deep - 0.027));
  }
  const bays = baysOf(wide);
  for (let k = 0; k <= bays; k++) {
    const end = k === 0 || k === bays;
    const x = (k / bays - 0.5) * wide;
    board(node, end ? 0.07 : 0.05, head, end ? deep : deep - 0.02, x, 0, deep / 2, mats.timber);
    if (!end) continue;
    const pilaster = frieze(node, mats, 'vine', head - 0.36, 0.062, x, head / 2 + 0.02, deep, {});
    pilaster.rotation.z = HALF_PI;
    const side = k ? 1 : -1;
    relief(node, mats, 'tracery', deep - 0.05, (deep - 0.05) * 1.47, x + side * 0.035, head * 0.66, deep / 2, { turn: side * HALF_PI });
    relief(node, mats, 'lozenge', deep - 0.05, deep - 0.05, x + side * 0.035, head * 0.27, deep / 2, { turn: side * HALF_PI });
  }
  board(node, wide - 0.05, low - 0.02, deep - 0.05, 0, 0.01, deep / 2, mats.timber);
  trim(node, SECTIONS.foot, wide + 0.07, deep, 0.025, 0.1, 0, 0, 0, mats.timber);
  board(over, wide + 0.078, 0.053, deep + 0.002, 0, head - 0.05, deep / 2 + 0.002, mats.timber);
  frieze(over, mats, 'arcade', wide, 0.085, 0, head + 0.045, deep);
  board(over, wide + 0.066, 0.1, deep - 0.01, 0, head, deep / 2 - 0.005, mats.timber);
  trim(over, SECTIONS.cornice, wide + 0.07, deep, 0.075, 0.13, 0, head + 0.09, 0, mats.timber);
  // Only the tall record cases have room above the cornice. The short
  // one stands under the arched window, and the astronomer's under a beam.
  if (count >= 6) archiveCrown(over, mats, wide, head + 0.22, bays);
}

/** The star of the Marshal flanked by carved vines. The brass marks below
 * count the bays of rolls from the left, as on a tally stick. */
function archiveCrown(node: Node, mats: CastleMats, wide: number, y: number, bays: number): void {
  const centre = Math.min(2.16, wide * 0.4), z = 0.26;
  board(node, wide - 0.11, 0.154, 0.056, 0, y, z, mats.planks);
  frieze(node, mats, 'vine', wide - 0.14, 0.126, 0, y + 0.078, z + 0.028);
  crest(node, centre, 0.61, 0.068, 0, y, z + 0.068, mats.timber);
  boss(node, mats, 'star', 0.205, 0, y + 0.302, z + 0.102);
  for (const side of [-1, 1]) {
    boss(node, mats, 'rosette', 0.078, side * centre * 0.26, y + 0.169, z + 0.102);
    const x = side * (wide / 2 - 0.14);
    turned(node, 'knob', 0.074, 0.21, x, y + 0.154, z, mats.timber, 9);
    fine(add(node, shapes.sphere(0.044, 8, 5), mats.gold, x, y + 0.358, z));
  }
  for (let k = 0; k < bays; k++) {
    const x = wide * ((k + 0.5) / bays - 0.5);
    fine(board(node, 0.194, 0.09, 0.024, x, y - 0.218, 0.361, mats.cast));
    for (let mark = 0; mark <= k; mark++) {
      fine(board(node, 0.009, 0.056, 0.006, x + (mark - k / 2) * 0.025, y - 0.201, 0.375, mats.gold, { ease: 0.002 }));
    }
  }
}

const baysOf = (wide: number): number => Math.max(1, Math.round(wide / 1.6));

/** a book begun this short of a bay's end is thicker than what's left by at most this (m): `shelfOfBooks` (books.ts) */
const OVER = 0.025;

/** Each of a bookcase's bays, clear of its uprights: where along it books may stand, from and to. */
export function bookBays(wide: number): [number, number][] {
  const bays = baysOf(wide);
  return Array.from({ length: bays }, (_, k) =>
    [(k / bays - 0.5) * wide + (k ? 0.032 : 0.045), ((k + 1) / bays - 0.5) * wide - (k + 1 < bays ? 0.032 : 0.045) - OVER]);
}

/** A rack of slatted shelves against a wall, what's kept on each laid by `fills` (its board's top y, which it is). */
export function rack(node: Node, mats: CastleMats, wide: number, deep: number, shelves: readonly number[], fills: (y: number, shelf: number) => void): void {
  const high = shelves[shelves.length - 1] + 0.48;
  for (const side of [-1, 1]) {
    for (const z of [0.05, deep - 0.03]) board(node, 0.06, high, 0.055, side * (wide / 2 - 0.03), 0, z, mats.timber);
    for (const y of [0.1, high - 0.12]) board(node, 0.03, 0.09, deep - 0.09, side * (wide / 2 - 0.03), y, deep / 2, mats.timber);
  }
  board(node, wide - 0.1, 0.1, 0.028, 0, high - 0.12, 0.05, mats.timber);
  shelves.forEach((y, shelf) => {
    const slats = Math.max(3, Math.round(deep / 0.13));
    for (let k = 0; k < slats; k++) board(node, wide - 0.08, 0.024, deep / slats - 0.022, 0, y - 0.024, ((k + 0.5) / slats) * (deep - 0.06) + 0.03, mats.planks);
    fine(board(node, wide - 0.1, 0.055, 0.018, 0, y - 0.034, deep - 0.012, mats.timber));
    fills(y, shelf);
  });
}

/** A desk on two pedestals of drawers (they open to +z), `wide` by `deep` and `high`, carved to the room, leather let into its top. */
export function desk(node: Node, mats: CastleMats, wide: number, deep: number, high: number): void {
  board(node, wide - 0.04, 0.05, deep - 0.04, 0, high - 0.05, 0, mats.planks);
  trim(node, SECTIONS.rail, wide - 0.04, deep - 0.04, 0.022, 0.048, 0, high - 0.051, -deep / 2 + 0.02, mats.timber, false);
  fine(board(node, wide - 0.32, 0.0035, deep - 0.26, 0, high - 0.0015, 0, mats.leather, { ease: 0 }));
  const [each, inset] = [0.54, deep - 0.14];
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 - each / 2 - 0.05);
    board(node, each - 0.02, high - 0.1, inset, x, 0.05, 0, mats.timber);
    trim(node, SECTIONS.foot, each - 0.02, inset, 0.028, 0.1, x, 0, -inset / 2, mats.timber, false);
    for (let k = 0; k < 3; k++) {
      const y = 0.125 + k * ((high - 0.2) / 3);
      const tall = (high - 0.2) / 3 - 0.018;
      fine(board(node, each - 0.07, tall, 0.022, x, y, inset / 2 + 0.01, mats.planks));
      frieze(node, mats, 'braid', each - 0.12, 0.045, x, y + tall - 0.035, inset / 2 + 0.021);
      pull(node, mats, x, y + tall * 0.55, inset / 2 + 0.021, 0.024);
    }
    panel(framed(node, x, 0, 0, Math.PI), mats, 'tracery', each - 0.05, high - 0.2, 0, 0.12, inset / 2, { wide: 0.06 });
    relief(node, mats, 'lozenge', inset - 0.24, inset - 0.24, side * (wide / 2 - 0.06), (high - 0.05) / 2 + 0.02, 0, { turn: side * HALF_PI });
  }
  const between = wide - each * 2 - 0.1;
  board(node, between, 0.16, 0.026, 0, high - 0.21, -inset / 2 + 0.03, mats.timber);
  frieze(node, mats, 'vine', between - 0.04, 0.11, 0, high - 0.13, -inset / 2 + 0.017, { turn: Math.PI });
  fine(board(node, between, 0.1, 0.022, 0, high - 0.15, inset / 2 - 0.01, mats.planks));
  pull(node, mats, 0, high - 0.09, inset / 2 + 0.001, 0.022);
}

/** A ladder to a case's upper shelves: two stiles, its foot 0.9 m out from its head, turned rungs. */
export function ladder(node: Node, mats: CastleMats, high: number): void {
  const rungs = Math.round(high / 0.3);
  const at = (side: number, share: number): Vec3 => V(side * (0.25 - 0.04 * share), high * share, 0.35 - 0.9 * share);
  for (const side of [-1, 1]) {
    const [foot, head] = [at(side, 0), at(side, 1)];
    const stile = board(node, 0.034, foot.distanceTo(head), 0.07, 0, 0, 0, mats.timber);
    stile.position.copy(foot.clone().lerp(head, 0.5));
    stile.quaternion.setFromUnitVectors(V(0, 1, 0), head.sub(foot).normalize());
    fine(add(node, shapes.sphere(0.03, 8, 6), mats.gold, ...at(side, 1.005).toArray() as [number, number, number]));
  }
  for (let k = 1; k < rungs; k++) {
    const [left, right] = [at(-1, k / rungs), at(1, k / rungs)];
    pole(node, left, right, 0.015, mats.planks, 7);
    for (const end of [left, right]) fine(add(node, shapes.torus(0.017, 0.004, 4, 8, TAU).rotateY(HALF_PI), mats.gold, end.x * 0.88, end.y, end.z));
  }
}
