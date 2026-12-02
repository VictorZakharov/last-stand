// The Carved Chess Set (data/decor.ts): a little walnut board of four squares by four, its pale squares inlaid in
// marble, with pieces turned in ivory and ebony standing on it: a king and a rook of each side and a pawn.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the board's side and thickness, how many squares a side, the inlay's thickness (m) */
const BOARD = { side: 0.22, thick: 0.012, squares: 4, inlay: 0.003 };

/** a man's profile from its foot up, `h` tall: a base, a waist, a body, a collar and a head, `r` its width */
const man = (r: number, h: number, head: number): ReturnType<typeof turned> => turned([[0, 0], [r, 0], [r, 0.12 * h],
  [r * 0.6, 0.2 * h], [r * 0.5, 0.5 * h], [r * 0.85, 0.62 * h], [r * 0.5, 0.68 * h], [head, 0.8 * h], [head * 0.7, h],
  [0, h]], 14);

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, BOARD.side, BOARD.thick, BOARD.side, [0, 0, 0], F.walnut);
  const cell = BOARD.side / BOARD.squares;
  const origin = -BOARD.side / 2 + cell / 2;
  for (let i = 0; i < BOARD.squares; i++) {
    for (let j = 0; j < BOARD.squares; j++) {
      if ((i + j) % 2) slab(g, cell, BOARD.inlay, cell, [origin + i * cell, BOARD.thick, origin + j * cell], F.marble);
    }
  }
  const foot = BOARD.thick + BOARD.inlay - 0.001;
  const pawn = man(0.011, 0.04, 0.009), rook = man(0.014, 0.055, 0.015), king = man(0.015, 0.075, 0.012);
  const put = (geo: typeof pawn, i: number, j: number, ivory: boolean): void => {
    part(g, geo, ivory ? F.marble : F.leather, [origin + i * cell, foot, origin + j * cell]);
  };
  put(king, 1, 0, true);
  put(rook, 2, 1, true);
  put(pawn, 0, 1, true);
  put(king, 2, 3, false);
  put(rook, 1, 2, false);
  put(pawn, 3, 2, false);
  // (a cross on each king's head)
  for (const [i, j] of [[1, 0], [2, 3]] as const) {
    part(g, shapes.box(0.003, 0.014, 0.003), F.gold, [origin + i * cell, foot + 0.08, origin + j * cell]);
  }
}
