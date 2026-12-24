// His longest way round: from the plates' shelf at the bar's far end to the clean mugs behind it, for `lab tavern` and
// `lab keeperday`. The mugs are 1.6 m from him past the bar's end and 12 m by his way, so for most of the walk he comes
// no nearer to them in a straight line. His watch on his own walks took that for being stuck, and after 10 s he was put
// back at his stand (#1689).
import { PLACES, SHELF_SLOTS } from '../../../src/data/tavern';
import { KEEPER_STUCK, PLATES_X, type TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Found } from './keeperKit';

const RATE = 60;
/** where his walk sets off, clear of the kegs as his task stands him there, and where it goes: the clean mugs' end
 *  nearest the plates' shelf (room m) */
const FROM = { ...PLACES.plates, x: PLATES_X };
const TO = { x: PLACES.mugs.x, z: SHELF_SLOTS[0], facing: PLACES.mugs.facing };
/** the longest he's given to come there, and then to come round (frames) */
const COMES_IN = 30 * RATE;
/** his way must be at least this much longer than the straight line, or the walk tries nothing (m) */
const LONGER_BY = 6;

/** Him walked round the bar from the plates' shelf to the clean mugs: he must come there by himself, never put back at
 *  his stand. */
export async function roundTheBar(tv: TavernKeeper, frames: (most: number, done: () => boolean) => Promise<void>,
  canary: boolean): Promise<Found> {
  const problems: string[] = [];
  tv.hop(FROM);
  await frames(COMES_IN, () => tv.doing().step === 'hop wait');
  if (tv.doing().step !== 'hop wait') problems.push(`round the bar: he never came to the plates (${tv.doing().where})`);
  const resetsWere = KEEPER_STUCK.resets;
  KEEPER_STUCK.asTheCrowFlies = canary;
  let longest = 0, took = 0, there = false;
  tv.hop(TO);
  await frames(COMES_IN, () => {
    const now = tv.doing();
    if (now.walking) longest = Math.max(longest, now.wayLeft);
    took++;
    there = now.step === 'hop wait';
    return there || KEEPER_STUCK.resets > resetsWere;
  });
  KEEPER_STUCK.asTheCrowFlies = false;
  const straight = Math.hypot(TO.x - FROM.x, TO.z - FROM.z);
  const putBack = KEEPER_STUCK.resets > resetsWere;
  if (longest < straight + LONGER_BY) {
    problems.push(`round the bar: his way was ${longest.toFixed(1)} m, too short to try his watch`);
  }
  if (putBack && !canary) problems.push(`round the bar: put back at his stand on his way (${KEEPER_STUCK.lastReset})`);
  else if (!there && !canary) problems.push(`round the bar: he never came to the clean mugs (${tv.doing().where})`);
  if (canary && !putBack) problems.push('round the bar canary: judged by the straight line, he was never put back');
  const ended = putBack ? 'put back at his stand' : there ? 'he came to it' : 'he never came';
  return {
    lines: [`round the bar: ${longest.toFixed(1)} m of way to the clean mugs ${straight.toFixed(1)} m off, `
      + `${(took / RATE).toFixed(1)} s, ${ended}`],
    problems,
  };
}
