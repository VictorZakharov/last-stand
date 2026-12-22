// A giant sculpted at a man's size: its pieces are laid on a small rig of the same joints, in the measures the kit is
// written in (bones, hands, cloth), then grown onto the rig it's drawn on. A scale on its root would do as much, but a
// giant whose joints the fight reads in metres keeps them.
import { Vec3, type Node } from '../../../engine/api/index.ts';
import { enlarged, type Piece, type Pieces } from './pieces';

/** `pieces`, laid on the joints `small`, grown `by` times onto the joints `large`, which stand in the same order. */
export function resized(pieces: Pieces, small: Node[], large: Node[], by: number): Pieces {
  const own = (node: Node): Node => {
    const at = small.indexOf(node);
    if (at < 0) throw new Error('a piece hung on a joint the small rig has not');
    return large[at];
  };
  const middle = new Vec3();
  return Object.fromEntries(Object.entries(pieces).map(([name, piece]): [string, Piece] => {
    const grown = enlarged(piece, by, middle);
    const on = Array.isArray(piece.on) ? piece.on.map(own) : own(piece.on);
    return [name, { ...grown, on, ...(piece.twin && { twin: own(piece.twin) }) }];
  }));
}
