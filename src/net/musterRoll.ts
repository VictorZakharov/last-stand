// Who gets a foe several of a Versus mob team wait for (net/versusMuster.ts): a roll weighed by what each has played
// so far this run (from the owner: "if multiple players requested it.. should be a fair roll, considering average mob
// quality they played before, if they played trash mobs, they should be given priority"). A foe's worth is what a wave
// pays for it, a boss's far over any other's; a player's average is over the time he played each, so a moment in a
// Voidling doesn't wipe out a boss played for a minute. Pure, and unit-tested (tools/lab/test/musterRoll.test.mjs).

/** a boss's worth beside the wave's foes' (a Voidling 1, the heaviest 5) */
const BOSS_WORTH = 10;
/** what a champion is worth over a plain foe of its kind */
const CHAMPION = 1.5;
/** the least a foe played counts for (s): one taken and lost at once was still played */
export const LEAST_PLAYED = 5;

/** What a player has played so far: his foes' worth by the seconds he played each, and those seconds. */
export interface Played { worth: number; seconds: number }

/** What a foe is worth to play: a boss's, else what the wave's budget pays for it, more for a champion. */
export function foeWorth(def: { boss?: unknown; cost: number }, champion = false): number {
  if (def.boss) return BOSS_WORTH;
  return Math.max(1, def.cost) * (champion ? CHAMPION : 1);
}

/** The average worth of what a player has played (the least of any foe's, 1, for one who has played none). */
export function meanWorth(played: Played | undefined): number {
  if (!played || played.seconds <= 0) return 1;
  return Math.max(1, played.worth / played.seconds);
}

/** Each player's share of the roll, in their order: the lower the average of what he has played, the larger. */
export function oddsOf(played: readonly (Played | undefined)[]): number[] {
  const weights = played.map((p) => 1 / meanWorth(p));
  const all = weights.reduce((sum, w) => sum + w, 0);
  return weights.map((w) => w / all);
}

/** The one the roll `u` (0 to 1) falls on, by those shares: his place among them (-1: nobody rolls). */
export function rolled(played: readonly (Played | undefined)[], u: number): number {
  const odds = oddsOf(played);
  let left = u;
  for (let i = 0; i < odds.length; i++) {
    left -= odds[i];
    if (left < 0) return i;
  }
  return odds.length - 1;
}
