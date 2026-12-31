// Flame Dance's clock, plain numbers alone: where she flies, how much of her ring lies, how far it has closed and whom
// it touches. The fight, her model, the effects and the tests all read this one clock.
import { RING } from '../data/foes/lunaveil.ts';
import type { XZ } from '../types';
import { TAU } from '../util.ts';

/** A ring being flown: its middle, the way from it to the middle of its gap, and how fast that wanders (rad/s). */
export interface Ring { x: number; z: number; from: number; wander: number }

/** the moments of it (s from its start): she begins to shed, the circle is whole, it has shut */
export const RING_AT = { sheds: RING.come, whole: RING.come + RING.fly, shut: RING.come + RING.fly + RING.close } as const;
export const RING_TIME = RING_AT.shut + RING.rest;
/** how far round the dust goes, from one side of the gap to the other (rad) */
export const ROUND = TAU - 2 * RING.gap;

const share = (time: number, from: number, long: number): number => Math.max(0, Math.min(1, (time - from) / long));

/** The ring `time` s in: the share of it she has shed, its outer edge (m), and where its gap is. */
export function ringAt(ring: Ring, time: number): { laid: number; radius: number; gap: number } {
  const closed = share(time, RING_AT.whole, RING.close);
  return {
    laid: share(time, RING_AT.sheds, RING.fly),
    radius: RING.radius * (1 - (1 - RING.least) * closed),
    gap: ring.from + ring.wander * closed * RING.close,
  };
}

/** Where she is on the circle once she sheds: from one side of the gap round to the other, and there till it's shut. */
export function flownTo(ring: Ring, time: number): { x: number; z: number; angle: number } {
  const angle = ring.from + RING.gap + ROUND * share(time, RING_AT.sheds, RING.fly);
  return { x: ring.x + Math.sin(angle) * RING.radius, z: ring.z + Math.cos(angle) * RING.radius, angle };
}

/** Whether the dust touches a body `time` s in. */
export function inRing(body: { pos: XZ; radius: number }, ring: Ring, time: number): boolean {
  if (time < RING_AT.sheds || time > RING_AT.shut) return false;
  const { laid, radius, gap } = ringAt(ring, time);
  const dx = body.pos.x - ring.x, dz = body.pos.z - ring.z, out = Math.hypot(dx, dz), half = body.radius * 0.5;
  if (out - half > radius || out + half < radius * (1 - RING.thick)) return false;
  const round = ((Math.atan2(dx, dz) - gap) % TAU + TAU) % TAU;
  return round > RING.gap && round < RING.gap + ROUND * laid;
}
