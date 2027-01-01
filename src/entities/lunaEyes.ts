// Her stare as plain numbers: when each flash comes, and whom it takes. The fight, her model, the effects, the AI
// heroes and the tests all read this.
import { EYES } from '../data/foes/lunaveil.ts';
import type { XZ } from '../types';

/** how many times she stares, by her phase, and how long it all takes, her heart open at its end (s) */
export const staresOf = (phase: number): number => EYES.stares + (phase ? EYES.more : 0);
export const eyesTime = (phase: number): number => (staresOf(phase) - 1) * EYES.every + EYES.warn + EYES.weak;

const off = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** Whether a hero at `pos` looking along `facing` meets the eyes of a moth at (x, z) turned along `aim`: he's before
 *  her, near enough, and has her in his sight. What stands between them is the caller's to ask. */
export function meetsEyes(pos: XZ, facing: number, x: number, z: number, aim: number): boolean {
  const dx = pos.x - x, dz = pos.z - z;
  if (Math.hypot(dx, dz) > EYES.reach) return false;
  return off(Math.atan2(dx, dz), aim) < EYES.front && off(Math.atan2(-dx, -dz), facing) < EYES.half;
}
