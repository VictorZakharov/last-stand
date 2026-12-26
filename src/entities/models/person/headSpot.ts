// Where the head grown for one of the village's folk goes on him, and what his pose turns of it: made with his body, so
// he can be stood and posed before his head has come.
import { Node, Vec3 } from '../../../engine/api/index.ts';
import { EYE } from '../face';
import { toGroup } from '../head';

/** the middle of a pair of eyes' front (m, in a head of a man's own size): what a man with no spectacles is set by */
const EYES_FRONT = new Vec3(0, 0.121, 0.0848);

/** A head's place on its joint. */
export interface HeadSpot {
  /** as large as his head is for his body: his hat is shaped in it, and points of his face are told in it (`toGroup`) */
  place: Node;
  /** his left eye and his right, turned as he looks: the drawn ones turn by them */
  eyes: readonly [Node, Node];
  /** the middle of his spectacles' front, or of his eyes' where he wears none (m, in `place`) */
  front: Vec3;
}

/** The spot for a head `size` times a man's own on `joint`, set by its `front`. */
export function headSpot(joint: Node, { size = 1, front = EYES_FRONT }: { size?: number; front?: Vec3 } = {}): HeadSpot {
  const place = Object.assign(new Node(), { name: 'head spot' });
  place.scale.setScalar(size);
  joint.add(place);
  const eye = (side: 1 | -1): Node => {
    const made = Object.assign(new Node(), { name: 'eye' });
    toGroup(side * EYE.x, EYE.y, EYE.z, made.position);
    place.add(made);
    return made;
  };
  return { place, eyes: [eye(1), eye(-1)], front };
}
