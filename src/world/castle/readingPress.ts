// The library's reading press: a case no higher than a reader's chest, its books on both its sides and a sloping desk over
// each, the books too dear to leave the room chained to a rod along its ridge. It stands across the library's middle, which
// was bare boards from one table to the next.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { bookPile, openBook } from './bound';
import { newOutline, sawnOut } from './eased';
import { board, fine, framed, frieze, relief, SECTIONS, trim, turned } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { chain, chamberstick, sheetOf } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** half its depth, its desks' outer edges' height and its ridge's; its shelves' tops and the room over each (m) */
const PRESS = { half: 0.38, desk: 0.9, ridge: 1.1, shelves: [0.12, 0.5], space: 0.35 };

/** `wide` about x, a desk to +z and one to -z. What's kept on a shelf is laid by `fills`: on which side (its turn), from
 *  where to where along it, its top and the room over it. */
export function readingPress(node: Node, mats: CastleMats, wide: number, 
  fills: (turn: number, from: number, to: number, y: number, space: number) => void): void {
  const { half, desk, ridge, shelves, space } = PRESS;
  const outline = newOutline();
  outline.moveTo(-half, 0);
  outline.lineTo(half, 0);
  outline.lineTo(half, desk);
  outline.lineTo(0, ridge + 0.02);
  outline.lineTo(-half, desk);
  outline.lineTo(-half, 0);
  for (const end of [-1, 1]) {
    const x = end * (wide / 2 - 0.025);
    add(framed(node, x, 0, 0, Math.PI / 2), sawnOut(outline, 0.05, 1), mats.timber);
    relief(node, mats, 'tracery', half * 1.5, 0.66, x + end * 0.0255, 0.5, 0, { turn: end * (Math.PI / 2) });
    turned(node, 'finial', 0.03, 0.12, x, ridge + 0.13, 0, mats.gold, 10);
    board(node, 0.05, 0.14, 0.06, x, ridge, 0, mats.timber, { ease: 0.01 });
  }
  trim(node, SECTIONS.foot, wide + 0.02, half * 2, 0.025, 0.1, 0, 0, -half, mats.timber);
  board(node, wide - 0.1, ridge - 0.08, 0.02, 0, 0.03, 0, mats.beams);
  pole(node, V(-wide / 2, ridge + 0.1, 0), V(wide / 2, ridge + 0.1, 0), 0.008, mats.iron, 8);
  const slope = Math.atan2(ridge - desk, half);
  for (const turn of [0, Math.PI]) {
    const side = framed(node, 0, 0, 0, turn);
    for (const y of shelves) {
      board(side, wide - 0.1, 0.04, half - 0.03, 0, y - 0.04, half / 2 + 0.005, mats.beams);
      fine(frieze(side, mats, 'braid', wide - 0.12, 0.034, 0, y - 0.02, half - 0.0085));
      fills(turn, -wide / 2 + 0.06, wide / 2 - 0.08, y, space);
    }
    board(side, wide - 0.1, 0.05, 0.03, 0, desk - 0.06, half - 0.03, mats.timber);
    const top = framed(side, 0, (desk + ridge) / 2, half / 2);
    top.rotation.x = slope;
    const long = Math.hypot(half, ridge - desk) + 0.05;
    board(top, wide + 0.03, 0.028, long, 0, -0.012, 0.02, mats.planks);
    fine(board(top, wide - 0.02, 0.026, 0.02, 0, 0.016, long / 2, mats.timber, { ease: 0.005 }));
    // --- what's being read: a great book open and chained, a smaller by it, a sheet of somebody's notes ---
    const near = turn ? -1 : 1;
    openBook(top, mats, 0.46, 0.32, near * 0.5, 0.017, 0.02, near * 0.04, turn ? 'ledger' : 'pages');
    openBook(top, mats, 0.36, 0.26, near * -0.42, 0.017, 0.03, near * -0.06);
    sheetOf(top, mats, turn ? 'letter' : 'chart', turn ? 0.2 : 0.34, 0.26, near * 0.03, 0.018, 0.04, near * 0.1);
    for (const x of [0.5, -0.42]) {
      const hung = V(near * x, ridge + 0.09, 0.012), held = V(near * x + 0.05, ridge - 0.035, 0.115);
      chain(side, mats, hung, held, 0.022);
    }
  }
}

/** What stands on a table by a chair drawn up to read in: two books, a candle. */
export function besideAReader(node: Node, mats: CastleMats, y: number, seed: number): void {
  bookPile(node, mats, 0.12, y, 0.08, 3, seed);
  chamberstick(node, mats, -0.13, y, -0.1, 0.15);
}
