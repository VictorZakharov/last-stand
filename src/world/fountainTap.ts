import { WELL } from '../data/village';

/** Brass lip on the south side of the well. The bail rests to the carrier's right. */
export const TAP = { x: WELL.x - 0.263, y: 0.864, z: WELL.z + 1.32 };
export const tapReach = (child: boolean) => child ? 0.476 : 0.626;
