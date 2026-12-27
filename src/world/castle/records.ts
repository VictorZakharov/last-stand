// What the muniment room keeps that isn't books: rolls in their pigeonholes, a seal hung from each on its ribbon, and
// deeds in their boxes, leather, painted or iron-bound, a label on every one.
import type { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { board, fine, framed, stud } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** where a shelf's things stand (m): its bay, `from` to `to` along x, and its board's top */
export interface Shelf { from: number; to: number; y: number }

/** Pigeonholes on a shelf 0.41 high: a board between two rows, a wall every span, and rolls lying in each. */
export function pigeonholes(node: Node, mats: CastleMats, { from, to, y }: Shelf, seed: number): void {
  const rng = mulberry(seed);
  const [high, deep, middle] = [0.4, 0.3, 0.165];
  const wide = to - from + 0.024;
  const centre = (from + to) / 2 + 0.012;
  const cells = Math.max(3, Math.round(wide / 0.26));
  const each = wide / cells;
  board(node, wide, 0.014, deep, centre, y + high / 2 - 0.007, middle, mats.planks, { ease: 0.003 });
  for (let k = 1; k < cells; k++) board(node, 0.012, high - 0.004, deep - 0.004, centre - wide / 2 + k * each, y, middle, mats.planks, { ease: 0.003 });
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < cells; k++) {
      if (rng() < 0.1) continue;
      const [left, floor] = [centre - wide / 2 + k * each, y + row * (high / 2 + 0.007)];
      const count = 3 + Math.floor(rng() * 3);
      for (let one = 0; one < count; one++) {
        const upper = one > 2;
        // (as thick as the hole takes, and tan: thin and white they were a row of specks from across the room)
        const r = each * (0.128 + rng() * 0.02);
        const x = left + each * (upper ? 0.34 + (one - 3) * 0.32 : 0.18 + one * 0.31);
        const roll = framed(node, x, floor + r + (upper ? r * 1.7 : 0), middle + 0.02 + rng() * 0.03, (rng() - 0.5) * 0.06);
        fine(add(roll, shapes.cylinder(r, r, deep - 0.03, 12, 1, true).rotateX(Math.PI / 2), mats.sack));
        fine(add(roll, shapes.ring(r * 0.3, r, 12), one % 3 === 1 ? mats.sack : mats.canvas, 0, 0, deep / 2 - 0.015));
        if (rng() > 0.4) continue;
        // (its seal on a ribbon, hanging over the shelf's edge)
        const drop = 0.05 + rng() * 0.035;
        fine(board(roll, 0.008, drop, 0.0015, 0, -r - drop + 0.02, deep / 2 - 0.008, rng() < 0.5 ? mats.madder : mats.blue, { ease: 0 }));
        fine(add(roll, shapes.cylinder(0.0145, 0.0155, 0.007, 12).rotateX(Math.PI / 2), mats.red, 0, -r - drop + 0.014, deep / 2 - 0.004));
      }
    }
  }
}

/** Deed boxes along a shelf, one now and then on another's lid: no two alike, a ring to draw each out by and a label. */
export function deedBoxes(node: Node, mats: CastleMats, { from, to, y }: Shelf, seed: number): void {
  const rng = mulberry(seed);
  const covers = [mats.leather, mats.paintRed, mats.timber, mats.paintBlue, mats.planks, mats.paintGreen];
  let x = from + 0.01;
  let last = -1;
  while (x < to - 0.2) {
    const wide = Math.min(0.24 + rng() * 0.12, to - x);
    let kind = Math.floor(rng() * covers.length);
    if (kind === last) kind = (kind + 1) % covers.length;
    last = kind;
    const stack = rng() < 0.4 ? [0.15, 0.13] : [0.2 + rng() * 0.09];
    let foot = y;
    stack.forEach((high, level) => {
      const one = framed(node, x + wide / 2, foot, 0.17 + rng() * 0.012, (rng() - 0.5) * 0.04);
      const cover = covers[(kind + level * 2) % covers.length];
      const [w, deep] = [wide - 0.016 - level * 0.03, 0.27];
      board(one, w, high - 0.036, deep, 0, 0, 0, cover, { ease: 0.005 });
      board(one, w + 0.008, 0.034, deep + 0.008, 0, high - 0.036, 0, cover, { ease: 0.008 });
      const front = deep / 2;
      fine(board(one, 0.082, 0.05, 0.002, 0, high * 0.42, front, mats.page, { ease: 0 }));
      for (let line = 0; line < 2; line++) fine(board(one, 0.05 - line * 0.014, 0.0045, 0.001, -0.004, high * 0.42 + 0.029 - line * 0.014, front + 0.0014,
        mats.dark, { ease: 0 }));
      fine(add(one, shapes.torus(0.0145, 0.003, 5, 12), mats.gold, 0, high * 0.24, front + 0.004));
      for (const side of [-1, 1]) {
        fine(board(one, 0.02, high - 0.03, 0.003, side * (w / 2 - 0.028), 0.004, front, kind % 2 ? mats.gold : mats.cast, { ease: 0.0005 }));
        for (const up of [0.022, high - 0.058]) stud(one, side * (w / 2 - 0.028), up, front + 0.0014, 0.0042, mats.gold);
      }
      foot += high - 0.0015;
    });
    x += wide + 0.012;
  }
}
