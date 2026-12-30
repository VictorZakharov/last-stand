// How far a stream of shots strays round the aim: near true at first, wider the longer it fires (`SkillDef.strays`), and
// steadied again only slowly once it stops, so letting go for a moment and pressing again buys little of it back. A
// hero's own, kept past the channel that made it; every game grows its own copy of him's. The crosshair opens by it
// (ui/aimMarks.ts). Pure but for the hero it's kept by, so the lab's unit tests read it.

/** from its widest back to true, once the firing stops (s) */
export const STEADIES = 1.6;

/** A stream's own numbers: its least stray and its most (rad), and the seconds of firing between them. */
export interface Strays { least: number; most: number; over: number }

interface Stray { share: number; at: number; of: Strays }
const kept = new WeakMap<object, Stray>();

/** How far grown `who`'s stray is at `now` (0: true, 1: its widest). */
export function strayShare(who: object, now: number): number {
  const s = kept.get(who);
  return s ? Math.max(0, s.share - Math.max(0, now - s.at) / STEADIES) : 0;
}

/** `who` has fired for the `dt` s up to `now`: his stray grown by them. */
export function strayOn(who: object, of: Strays, dt: number, now: number): void {
  kept.set(who, { share: Math.min(1, strayShare(who, now - dt) + dt / of.over), at: now, of });
}

/** The most a shot of `who`'s strays from the aim at `now` (rad; 0 once he's steady again). */
export function strayAt(who: object, now: number): number {
  const s = kept.get(who), share = strayShare(who, now);
  return s && share > 0 ? s.of.least + (s.of.most - s.of.least) * share : 0;
}
