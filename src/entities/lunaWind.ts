// Lunaveil's gusts and swoops as plain numbers: when each beat of them comes, how far the wind or she has got, and
// whom it meets on the way. The fight, her model, the effects and the tests all read this one clock.
import { GUST, SWOOP } from '../data/foes/lunaveil.ts';
import type { XZ } from '../types';

/** A body the wind or she may meet. */
export interface InTheWay { pos: XZ; radius: number }

/** how many gusts she beats up and how many times she swoops, by her phase */
export const gustsOf = (phase: number): number => GUST.beats + (phase ? GUST.more : 0);
export const swoopsOf = (phase: number): number => SWOOP.runs + (phase ? SWOOP.more : 0);

/** a swoop's whole turn, from its lane being marked to the next one's (s) */
export const RUN = SWOOP.warn + SWOOP.fly + SWOOP.turn;
/** how long all her gusts take, her heart open at the end of it, and all her swoops (s) */
export const gustTime = (phase: number): number => (gustsOf(phase) - 1) * GUST.every + GUST.warn + GUST.weak;
export const swoopTime = (phase: number): number => swoopsOf(phase) * RUN - SWOOP.turn + SWOOP.recover;

/** The share of her lane she has flown `time` s after leaving its start: quick away, quickest in the middle. */
export function flown(time: number): number {
  const k = Math.max(0, Math.min(1, time / SWOOP.fly));
  return 0.4 * k + 0.6 * k * k * (3 - 2 * k);
}

/** Whether a wall of air from (x, z) along `aim`, gone from `from` to `to` m out since the last frame, met `body`. */
export function gustMeets(body: InTheWay, x: number, z: number, aim: number, from: number, to: number): boolean {
  const dx = body.pos.x - x, dz = body.pos.z - z;
  const along = dx * Math.sin(aim) + dz * Math.cos(aim), across = Math.abs(dx * Math.cos(aim) - dz * Math.sin(aim));
  const off = Math.hypot(dx, dz);
  if (along <= 0 || off - body.radius > Math.min(to, GUST.reach) || off + body.radius < from) return false;
  // (how far his middle is past the fan's edge, square to it: half of him in it is met)
  return across * Math.cos(GUST.half) - along * Math.sin(GUST.half) < body.radius * 0.5;
}

/** Whether she met `body`, flying her lane from (x, z) along `aim` from `from` to `to` m since the last frame:
 *  her head and claws reach on past her middle, or a hero with his back to a tree was safe at the lane's end. */
export function swoopMeets(body: InTheWay, x: number, z: number, aim: number, from: number, to: number): boolean {
  const dx = body.pos.x - x, dz = body.pos.z - z;
  const along = dx * Math.sin(aim) + dz * Math.cos(aim), across = Math.abs(dx * Math.cos(aim) - dz * Math.sin(aim));
  return across < SWOOP.wide + body.radius * 0.5 && along + body.radius > from && along - body.radius < to + SWOOP.nose;
}
