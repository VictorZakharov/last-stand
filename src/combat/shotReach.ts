// What a drawn shot loosed at a foe would strike, and what that is worth for the time it takes: an AI hero's brain
// asks it as he chooses an arrow and who to aim it at (`entities/heroBrain.ts`).
import type { Body } from './blowReach.ts';

/** A drawn shot's numbers, as a skill's data has them. */
export interface Shot {
  damage: number;
  range: number;
  /** its draw, and what follows the loose (s) */
  draw: number;
  /** loosed whole at once, its draw only the raise (a crossbow's) */
  snap?: boolean;
  castTime: number;
  /** arrows a loose, and the turn between two of them (rad) */
  missiles?: number;
  spread?: number;
  /** the shares each foe it passes through takes, one after another (none: the first stops it) */
  falloff?: readonly number[];
  /** how much harder it strikes drawn to its full */
  fullBonus?: number;
}

/** an arrow is counted on a body only this near its middle (a share of its radius): one off its edge may miss */
const WELL_ON = 0.8;

/** Only the number struck affects the total. The first N shares are the same in any body order. */
function arrowShares(heading: number, range: number, bodies: readonly Body[], falloff?: readonly number[]): number {
  const wayX = Math.sin(heading), wayZ = Math.cos(heading);
  let hits = 0, sum = 0;
  for (const { dx, dz, radius } of bodies) {
    const along = dx * wayX + dz * wayZ;
    if (along > 0 && along <= range && Math.abs(dx * wayZ - dz * wayX) < radius * WELL_ON) {
      if (!falloff) return 1;
      sum += falloff[Math.min(hits++, falloff.length - 1)];
    }
  }
  return sum;
}

/** How many times its damage a shot at `heading` deals among `bodies`: a share for each foe it goes through, or one
 *  for each of its arrows that meets anyone. */
export function sharesStruck(shot: Shot, heading: number, bodies: readonly Body[]): number {
  const { falloff, missiles = 1, spread = 0, range } = shot;
  if (falloff) return arrowShares(heading, range, bodies, falloff);
  let struck = 0;
  for (let arrow = 0; arrow < missiles; arrow++) {
    const turn = (arrow - (missiles - 1) / 2) * spread;
    struck += arrowShares(heading + turn, range, bodies);
  }
  return struck;
}

/** What a shot at `heading` deals a second of its draw and its follow-through. */
export const shotWorth = (shot: Shot, heading: number, bodies: readonly Body[]): number =>
  shot.damage * (1 + (shot.fullBonus ?? 0)) * sharesStruck(shot, heading, bodies) / ((shot.snap ? 0 : shot.draw) + shot.castTime);
