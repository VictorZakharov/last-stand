import type { Node } from '../../engine/api/index.ts';
import { board, fine, pull, stud, turned } from './joinery';
import type { CastleMats } from './mats';

/** A working bench: a thick top of five planks clamped at its ends, drawers under it (to +z), turned legs and a slatted shelf. */
export function workbench(node: Node, mats: CastleMats, wide: number, deep: number, high: number, drawers = 3): void {
  const each = (deep - 0.02) / 5;
  for (let k = 0; k < 5; k++) board(node, wide - 0.2, 0.085, each - 0.004, 0, high - 0.085, (k - 2) * each, k % 2 ? mats.timber : mats.planks);
  for (const side of [-1, 1]) {
    board(node, 0.095, 0.088, deep, side * (wide / 2 - 0.05), high - 0.0875, 0, mats.timber);
    for (let k = 0; k < 5; k++) stud(node, side * (wide / 2 - 0.05), high - 0.045, deep / 2 - 0.0005, 0.01, mats.iron);
    const [x, long] = [side * (wide / 2 - 0.14), deep - 0.16];
    for (const end of [-1, 1]) {
      const z = (end * long) / 2;
      board(node, 0.1, 0.2, 0.1, x, high - 0.285, z, mats.timber);
      turned(node, 'leg', 0.056, high - 0.285 - 0.24, x, 0.24, z, mats.timber, 11);
      board(node, 0.095, 0.24, 0.095, x, 0, z, mats.timber);
    }
    board(node, 0.03, 0.15, long - 0.08, x, high - 0.235, 0, mats.timber);
    board(node, 0.04, 0.06, long - 0.08, x, 0.12, 0, mats.timber);
  }
  for (const side of [-1, 1]) board(node, wide - 0.36, 0.15, 0.03, 0, high - 0.235, side * (deep / 2 - 0.1), mats.timber);
  for (let k = 0; k < drawers; k++) {
    const share = (wide - 0.42) / drawers;
    const x = (k - (drawers - 1) / 2) * share;
    fine(board(node, share - 0.05, 0.115, 0.02, x, high - 0.217, deep / 2 - 0.077, mats.planks));
    pull(node, mats, x, high - 0.145, deep / 2 - 0.067, 0.022);
  }
  const slats = Math.max(3, Math.round(deep / 0.17));
  for (let k = 0; k < slats; k++) board(node, wide - 0.22, 0.024, 0.1, 0, 0.18, (k - (slats - 1) / 2) * ((deep - 0.2) / slats), mats.planks);
}
