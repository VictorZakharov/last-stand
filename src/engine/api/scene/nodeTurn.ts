// A node's turn handed on as plain numbers (a worker to the page), so it reads there as it did where it was made.
import type { EulerOrder } from '../math/index.ts';
import type { Node } from './node.ts';

/** A node's turn: its quaternion, and its angles with the order they're read in (none where the quaternion was what
 *  was written last). */
export interface NodeTurn { quaternion: number[]; angles: number[] | null; order: EulerOrder }

/** `node`'s turn, to be kept by `keepTurn`. */
export function turnOf(node: Node): NodeTurn {
  const { rotation } = node;
  const angles = rotation.stale ? null : [rotation.x, rotation.y, rotation.z];
  return { quaternion: node.quaternion.toArray(), angles, order: rotation.order };
}

/**
 * `turn` set on `node`, its angles as they were written. By the quaternion alone half a turn about y reads back as x
 * and z turned and y at nought, so the game's next write of `rotation.y` undid it: every white knight a room's worker
 * had built faced its own player.
 */
export function keepTurn(node: Node, turn: NodeTurn): void {
  const { rotation } = node;
  rotation.order = turn.order;
  node.quaternion.fromArray(turn.quaternion);
  if (!turn.angles) return;
  const [x, y, z] = turn.angles;
  rotation.store(x, y, z);
  rotation.stale = false;
}
