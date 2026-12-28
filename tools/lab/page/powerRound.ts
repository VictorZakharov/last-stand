// Whether a Power Strike from the side is seen to go round as the arrow on the ground said it would, read off where its
// tip was each frame (powerPack.ts). Numbers alone (test/powerRound.test.mjs).
/** a cut across is seen to go round as its arrow says: its tip this far to either side (degrees) and, where it's ahead
 * of
 *  him (degrees), at arm's length (m), no higher in one place than another by more than this (m), and never crossing
 *  this few degrees or less in a frame */
// (a Mace, the shortest, comes in to 1.17 m as it sets off, and one ended at 74 degrees)
const ROUND = { side: 72, ahead: 60, out: 1.1, level: 0.45, creeps: 4.5 };

/** Where the tip was in a frame: the cut's beat, how far round to his left (degrees), how far out and how high (m). */
export interface Tip { beat: number; round: number; out: number; high: number }

/** What's wrong with how a cut across went round, seen from outside. */
export function roundFaults(tips: readonly Tip[]): string[] {
  const found: string[] = [];
  const goes = Math.sign(tips.at(-1)!.round - tips[0].round);
  const before = Math.min(...tips.map(({ round }) => goes * round));
  const after = Math.max(...tips.map(({ round }) => goes * round));
  if (before > -ROUND.side || after < ROUND.side) {
    found.push(`its tip went from ${before.toFixed(0)} to ${after.toFixed(0)} degrees, not the whole arrow`);
  }
  const crossing = tips.filter(({ round }) => Math.abs(round) <= ROUND.ahead);
  const near = Math.min(...crossing.map(({ out }) => out));
  if (near < ROUND.out) found.push(`its tip came in to ${near.toFixed(1)} m of him`);
  const highs = crossing.map(({ high }) => high), rises = Math.max(...highs) - Math.min(...highs);
  if (rises > ROUND.level) found.push(`its tip rose or fell ${rises.toFixed(2)} m on its way round`);
  const slow = tips.findIndex(({ round }, k) => k > 0 && Math.abs(round) <= ROUND.ahead
    && goes * (round - tips[k - 1].round) < ROUND.creeps);
  if (slow > 0) found.push(`its tip crept, ${tips[slow].round.toFixed(0)} degrees round`);
  return found;
}
