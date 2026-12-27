// The seat of a chair as what a sat man's clothes lie on (person/dressed.ts).
import { Vec3, type Node } from '../../engine/api/index.ts';
import type { SatOn } from './person/worn';

/** a chair's seat, in its own frame: its middle's place back, half its width and depth and its top (m); and how near him
 *  it's his (m) */
const SEAT = { z: -0.04, wide: 0.245, deep: 0.235, top: 0.462, near: 1.2 };

/** Whether `chair` stands within a stride of `at`. */
function nearBy(chair: Node, at: Vec3): boolean {
  chair.updateWorldMatrix(true, false);
  const { elements } = chair.matrixWorld;
  return Math.hypot(elements[12] - at.x, elements[14] - at.z) < SEAT.near;
}

/** The seat of `chair` where it is now, or none where it's no stride from `at`: what a coat of his body lies on. */
export function seatOf(chair: Node | null, at: Vec3): SatOn | null {
  if (!chair || !nearBy(chair, at)) return null;
  const middle = new Vec3(0, SEAT.top, SEAT.z).applyMatrix4(chair.matrixWorld);
  const ahead = new Vec3(0, 0, 1).transformDirection(chair.matrixWorld);
  return [middle.x, middle.y, middle.z, Math.atan2(ahead.x, ahead.z), SEAT.wide, SEAT.deep];
}
