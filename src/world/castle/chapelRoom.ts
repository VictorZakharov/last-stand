// The chapel over the council's chamber, on the first floor: its altar under a stained window to the east, pews for the
// garrison's half, a book of the castle's own on its lectern, and a stand of small candles that's never quite dark.
// (The frame is ridersRooms.ts'.)
import { UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { openBook } from './bound';
import { newOutline, sawnOut } from './eased';
import { banner } from './fittings';
import { lectern, chest } from './furniture';
import { tapestry } from './hangings';
import { board, boss, fine, framed, frieze, panel, relief } from './joinery';
import type { Shell } from './keep';
import { add, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { rest } from './rest';
import { runnerRug, rug } from './rugs';
import { candelabrum, candle, sconce, vessel } from './wares';
import { overAnEdge } from './woollens';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const { top } = UPPER;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** The altar (its frame: its back at z = 0): a slab on carved stone, its cloth, a gilt star in its rays between two tall
 *  lights. */
function altar(node: Node, mats: CastleMats): void {
  const [wide, deep, high] = [2.1, 0.72, 0.96];
  board(node, wide + 0.9, 0.028, deep + 1.0, 0, 0, deep / 2 + 0.28, mats.marble, { ease: 0.008 });
  board(node, wide - 0.1, 0.14, deep - 0.06, 0, 0.028, deep / 2 + 0.02, mats.trim, { ease: 0.016 });
  board(node, wide - 0.24, high - 0.26, deep - 0.18, 0, 0.16, deep / 2 + 0.02, mats.trim);
  board(node, wide, 0.1, deep, 0, high - 0.1, deep / 2 + 0.02, mats.marble, { ease: 0.016 });
  const front = deep - 0.07 + 0.001;
  for (const x of [-0.72, 0.72]) relief(node, mats, 'tracery', 0.42, 0.62, x, 0.51, front, { material: mats.carvedStone });
  frieze(node, mats, 'vine', wide - 0.3, 0.075, 0, high - 0.15, front, { material: mats.carvedStone });
  overAnEdge(node, mats.velvet, high + 0.001, 0.12, deep + 0.022, { wide: 0.86, drop: 0.56, folds: 2, deep: 0.008, seed: 6 });
  for (const side of [-1, 1]) {
    vessel(node, [[0.085, 0], [0.09, 0.014], [0.05, 0.034], [0.02, 0.06], [0.017, 0.16], [0.032, 0.185], [0.017, 0.21], [0.016, 0.34], [0.034, 0.37],
      [0.055, 0.385], [0.055, 0.394], [0, 0.394]], side * 0.78, high, 0.3, mats.wornGold, 16);
    candle(node, mats, side * 0.78, high + 0.394, 0.3, side < 0 ? 0.26 : 0.21);
  }
  // (the watch's star, thirteen rays about it, on a stem from its foot)
  vessel(node, [[0.1, 0], [0.105, 0.016], [0.05, 0.04], [0.02, 0.07], [0.016, 0.2], [0.02, 0.22], [0, 0.22]], 0, high, 0.28, mats.wornGold, 16);
  const star = framed(node, 0, high + 0.42, 0.28);
  for (let k = 0; k < 13; k++) {
    const angle = (TAU * k) / 13 + Math.PI / 2;
    const far = k % 2 ? 0.19 : 0.245;
    const ray = fine(add(star, shapes.cone(0.012, far - 0.08, 5), mats.wornGold, Math.cos(angle) * (far + 0.08) / 2, Math.sin(angle) * (far + 0.08) / 2, 0));
    ray.rotation.z = angle - Math.PI / 2;
  }
  add(star, shapes.torus(0.09, 0.011, 7, 28), mats.wornGold);
  boss(star, mats, 'star', 0.084, 0, 0, 0.004);
  boss(star, mats, 'star', 0.084, 0, 0, -0.004, { turn: Math.PI });
  openBook(node, mats, 0.34, 0.24, 0.36, high + 0.002, 0.44, 0.2);
}

/** A pew `long` (its frame: its back at z = 0, who sits looks to +z): a poppy's head on either end, tracery along its back. */
function pew(node: Node, mats: CastleMats, long: number): void {
  rest(node, { kind: 'bench', height: 0.47, span: long / 2 - 0.34, depth: 0.27 });
  board(node, long - 0.06, 0.045, 0.38, 0, 0.425, 0.26, mats.planks);
  board(node, long - 0.06, 0.5, 0.032, 0, 0.44, 0.045, mats.timber);
  const bays = Math.round(long / 0.62);
  for (let k = 0; k < bays; k++) {
    const x = (k - (bays - 1) / 2) * ((long - 0.12) / bays);
    panel(framed(node, x, 0, 0.032, NORTH), mats, 'tracery', (long - 0.12) / bays, 0.4, 0, 0.49, 0, { wide: 0.045 });
  }
  board(node, long, 0.05, 0.075, 0, 0.93, 0.045, mats.timber, { ease: 0.012 });
  // (where a book lies for who kneels behind, and the board they kneel on)
  board(node, long - 0.08, 0.02, 0.17, 0, 0.8, -0.075, mats.planks);
  board(node, long - 0.1, 0.09, 0.19, 0, 0.03, -0.2, mats.planks);
  const end = newOutline();
  end.moveTo(-0.02, 0);
  end.lineTo(-0.02, 0.96);
  end.quadraticCurveTo(-0.1, 1.05, -0.03, 1.13);
  end.quadraticCurveTo(0.0, 1.24, 0.05, 1.26);
  end.quadraticCurveTo(0.1, 1.24, 0.13, 1.13);
  end.quadraticCurveTo(0.2, 1.05, 0.12, 0.96);
  end.quadraticCurveTo(0.16, 0.68, 0.43, 0.6);
  end.quadraticCurveTo(0.49, 0.56, 0.47, 0.46);
  end.lineTo(0.47, 0);
  end.lineTo(-0.02, 0);
  for (const side of [-1, 1]) {
    add(node, sawnOut(end, 0.05, 4).rotateY(-Math.PI / 2), mats.timber, side * (long / 2 - 0.02), 0, 0);
    boss(framed(node, side * (long / 2 + 0.006), 0, 0.05), mats, 'rosette', 0.052, 0, 1.13, 0, { turn: side * Math.PI / 2 });
  }
}

/** An iron stand of small candles, three rows of them, most of them lit. */
function votives(node: Node, mats: CastleMats): void {
  for (const side of [-1, 1]) {
    pole(node, V(side * 0.42, 0, -0.16), V(side * 0.42, 1.08, -0.16), 0.014, mats.iron, 8);
    pole(node, V(side * 0.42, 0, 0.2), V(side * 0.42, 0.8, 0.2), 0.014, mats.iron, 8);
    pole(node, V(side * 0.42, 1.08, -0.16), V(side * 0.42, 0.8, 0.2), 0.012, mats.iron, 8);
  }
  for (let row = 0; row < 3; row++) {
    const [y, z] = [0.8 + row * 0.125, 0.17 - row * 0.15];
    board(node, 0.86, 0.014, 0.12, 0, y, z, mats.iron, { ease: 0.004 });
    for (let k = 0; k < 7; k++) {
      const [x, high] = [(k - 3) * 0.118 + ((k + row) % 2) * 0.008, 0.045 + ((k * 5 + row * 3) % 6) * 0.017];
      vessel(node, [[0, 0], [0.026, 0], [0.029, 0.013], [0.022, 0.008], [0, 0.008]], x, y + 0.014, z, mats.cast, 9);
      if ((k * 2 + row) % 5) candle(node, mats, x, y + 0.02, z, high);
      else fine(add(node, shapes.cylinder(0.012, 0.014, high, 8), mats.wax, x, y + 0.02 + high / 2, z));
    }
  }
  board(node, 0.2, 0.15, 0.13, 0.28, 0.28, 0.02, mats.timber);
  board(node, 0.9, 0.012, 0.34, 0, 0.268, 0.02, mats.iron, { ease: 0.003 });
}

/** A stoup of water on its shaft by the door. */
function stoup(node: Node, mats: CastleMats): void {
  board(node, 0.42, 0.1, 0.42, 0, 0, 0, mats.trim, { ease: 0.014 });
  vessel(node, [[0.16, 0.1], [0.17, 0.13], [0.1, 0.17], [0.085, 0.22], [0.085, 0.62], [0.12, 0.67], [0.12, 0.7], [0.2, 0.78], [0.26, 0.88], [0.27, 0.96],
    [0.235, 0.96], [0.21, 0.89], [0, 0.86]], 0, 0, 0, mats.marble, 20);
  fine(add(node, shapes.circle(0.225, 22).rotateX(-Math.PI / 2), mats.pool, 0, 0.93, 0));
}

/** The chapel. */
export function* chapel(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.chapel;
  const middle = (north + south) / 2;
  stood(yard, 'altar', east, middle, WEST, altar);
  yield;
  passed(yard, "the chapel's carpet", (west + east) / 2 - 1.1, middle, EAST, (node) => runnerRug(node, mats, 0, -3.4, 2.44, 1.25));
  passed(yard, "the altar's rug", east - 2.65, middle, EAST, (node) => rug(node, mats, 0, 0, 2.6, 1.3, 'madder'));
  yield;
  for (const side of [-1, 1]) stood(yard, 'candelabrum', east - 0.75, middle + side * 1.75, 0.4 * side, candelabrum, { one: true });
  // --- the pews, either side of the way up to it (two metres from one to the next: at one and a quarter nobody could
  // get in to sit on any but the front ones) ---
  for (const x of [9.1, 11.1]) for (const side of [-1, 1]) {
    stood(yard, 'pew', x, middle + side * 1.95, EAST, (node) => pew(node, mats, 2.3));
  }
  yield;
  stood(yard, 'the lectern', east - 3.1, middle - 1.55, WEST, (node) => lectern(node, mats), { one: true });
  stood(yard, 'the candle stand', 13.0, south - 0.36, NORTH, votives);
  yield;
  stood(yard, 'stoup', west + 0.29, -6.1, 0, stoup, { one: true });
  stood(yard, "the chapel's chest", 14.9, south - 0.4, NORTH, (node) => chest(node, mats, 0, 0, 1.25));
  yield;
  hungOn(shell.above.between, 'the tapestry of the tree', 11.2, south, NORTH, top, mats, (node) => tapestry(node, mats, 0, 3.42, 1.3, 2.25, 'tree'));
  hungOn(shell.above.between, 'the tapestry of the star', 14.7, south, NORTH, top, mats, (node) => tapestry(node, mats, 0, 3.42, 1.9, 1.9, 'star'));
  yield;
  for (const x of [7.3, 10.1, 13.2]) hungOn(shell.sides.north, 'sconce', x, north, SOUTH, top, mats, (node) => sconce(node, mats, 0, 1.95));
  for (const x of [9.2, 12.9]) hungOn(shell.above.between, 'sconce', x, south, NORTH, top, mats, (node) => sconce(node, mats, 0, 1.95));
  yield;
  hungOn(shell.above.east, 'a banner', west, -8.9, EAST, top, mats, (node) => banner(node, 0, 3.5, 0.12, 1.0, 2.2, mats, yard.updaters));
}
