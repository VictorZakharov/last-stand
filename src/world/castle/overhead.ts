// What a piece carries over itself: a bed's canopy, a case's back and top, a stove's pipe. The camera from above looks
// down on a room with its ceiling off, and saw a blank board where the bed or the books are: these go with the ceiling.
import { Node } from '../../engine/api/index.ts';

/** A node of `piece`'s for what's over it, in the piece's own frame. (Merged by itself whichever way the piece is:
 *  what's kept to itself, a bed, `keepApart`, and what a room's merge takes.) */
export function overhead(piece: Node): Node {
  const part = new Node();
  part.name = 'overhead';
  part.userData.overhead = part.userData.mergeApart = part.userData.mergeWithin = true;
  piece.add(part);
  return part;
}

/** Every such node under `place`, to be shown and hidden with its ceiling. Asked once all of it is built. */
export function overheadIn(place: Node): Node[] {
  const found: Node[] = [];
  place.traverse((part) => { if (part.userData.overhead) found.push(part); });
  return found;
}
