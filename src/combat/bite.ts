// How a weapon is checked in the body it meets, on its cut's own clock: read by the game (skills/cleave.ts) and by the
// pose studio (tools/pose), which plays a chain with no game.
import { release } from '../entities/impact.ts';

/** How much of a blow's check in the body it meets his arm and weapon take (0 to 1): the heavier the head, the harder it
 *  bites. (At 0.18 for all, a maul went through a foe as a sword's edge does.) */
const BITES: Record<string, number> = { Sword: 0.75, Axe: 0.8, Mace: 0.8, Greatsword: 0.92, Greataxe: 0.95, Maul: 0.95 };
export const biteOf = (weapon: string | null): number => BITES[weapon ?? ''] ?? 0.18;
/** ...and how much of its hold a cut of the chain keeps: at a fifth of it, as a grazing edge's, it went through a body at one
 *  speed (three frames in it, and then on, is a blow) */
export const CATCHES = 0.8;
/** the hold a cut of the chain is given in a body (s), before what the body resists: at 0.033, a sword was held one frame */
export const CAUGHT = 0.11;
/** ...and the chain's overhead, his whole weight in it: the longest (as any chop's, it had half a side cut's) */
export const CROWNED = 0.15;
/** the most of what is left of a cut its hold may take: a chop's, and any other's */
const BUDGET = { chop: 0.24, cut: 0.28 };

/** A cut's clock (s): how far into it he is, its length, and when its blow lands. */
export interface CutClock { t: number; dur: number; fireAt: number }

/** A chained cut's beats with its weapon checked in the body it met: the cut's own, and its stroke's, which is what his arm
 *  and trunk are posed by. (The stroke's was left on its own clock, and every tapped cut went through a foe unchecked.) */
export function bitten(cut: { beat: number; stroke?: { beat: number } }, contact: number, bite: number): void {
  cut.beat += bite * (contact - cut.beat);
  if (cut.stroke) cut.stroke.beat += bite * (contact - cut.stroke.beat);
}

/** How long a blow is held in a body that resists by `resistance`, `pause` its hold for an ordinary one (s). */
export const heldFor = ({ t, dur }: CutClock, pause: number, resistance: number, chop: boolean): number =>
  Math.min(Math.max(0, dur - t) * (chop ? BUDGET.chop : BUDGET.cut), pause * (chop ? Math.min(1, resistance) : resistance));

/** The cut's beat, its weapon checked in the body it met at `at`. (From the actual meeting point, even if the first body
 *  in a pack was reached before the authored centre key.) */
export function checkedBeat(c: CutClock, { at, hold }: { at: number; hold: number }, run: number, drags: number): number {
  const met = at < c.fireAt ? (at - run) / (c.fireAt - run) : 1 + (at - c.fireAt) / (c.dur - c.fireAt);
  const since = c.t - at, left = c.dur - at;
  if (drags === HEAVY) return met + (2 - met) * drivenThrough(since, left, hold);
  return met + (2 - met) * release(since, left, hold) ** drags;
}

/** A two-hander's way on through a body (0 to 1), `since` seconds in it of the `left` its cut has: sunk in a little further
 *  all the while it is held, then out of it at one speed and slower from there by its keys. (Let go as the others are, it made up
 *  the time it was held: slow in the body and at its fastest in the empty air past it, a blow that wasn't sure of itself.) */
function drivenThrough(since: number, left: number, hold: number): number {
  if (since >= left) return 1;
  if (since <= hold) return SINKS * Math.max(0, since) / hold;
  return SINKS + (1 - SINKS) * ((since - hold) / (left - hold)) ** 1.1;
}
const SINKS = 0.03;

/** how slowly a weapon drags on out of the body that stopped it (1: as `release` has it): at 1 it was held six frames and out
 *  on the far side two after, half a metre a frame, as if nobody stood there */
export const dragOf = (twoHanded: boolean, pair: boolean): number => (!pair || twoHanded ? HEAVY : 1.15);
const HEAVY = 0;
