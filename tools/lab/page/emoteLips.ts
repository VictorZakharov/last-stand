import type { Model } from '../../../src/types';
import { grownOn } from '../../../src/entities/models/person/heroHead';

/** how far his face may be from how it was once he's done (its own small moves go on), and his lips parted */
const SETTLED = { moved: 0.25, open: 0.05 };

/** What the grown head on `model` does with his face now: how far his mouth is open (1 a vowel said out loud), how far
 *  his face has moved from how it was as this was called (1 a whole expression), and whether he's as he was. */
export function emoteLips(model: Model) {
  const head = grownOn(model);
  if (!head) throw Error('No grown head on him');
  const rest = head.expression.moves.slice();
  return () => {
    const { open, moves } = head.expression;
    const moved = Math.max(...moves.map((move, at) => Math.abs(move - rest[at])));
    return { open, moved, restored: open < SETTLED.open && moved < SETTLED.moved };
  };
}
