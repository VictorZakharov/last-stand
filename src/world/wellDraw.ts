// The lip of the wooden runnel and the hanging pull on the other side.
// Measurements in metres, in the well's frame. One user at a time.
import { WELL } from '../data/village';
import { clamp } from '../util';

export const LIP = { x: WELL.x - 0.263, y: 0.864, z: WELL.z + 1.32 };
export const fillReach = (child: boolean) => child ? 0.476 : 0.626;
export const PULL = { x: 0.248, z: 1.535, rest: 1.22, drop: 0.29 };
const ease = (x: number) => { const u = clamp(x, 0, 1); return u * u * (3 - 2 * u); };

// Wind up out of the shaft, tip against the lip, then pay out the line.
// Use the errand clock for both hands and tackle, including late joins.
export const liftAt = (t: number) => ease((t - 0.61) / 0.93) * ease((7.43 - t) / 0.92);
export const tipAt = (t: number) => ease((t - 1.54) / 0.58) * ease((6.51 - t) / 0.64);
export const knotAt = (t: number) => PULL.rest - PULL.drop * (0.78 * liftAt(t) + 0.22 * tipAt(t));
export const FLOW = { from: 1.94, to: 6.1 };
