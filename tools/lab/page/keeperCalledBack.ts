// What `lab keeperday --parts calledback` drives of the keeper called back to the bar by a talk just after he has set
// off from it: his rag is at his belt and he goes to it on the way, his hand within a step of the bar he wiped last.
// In the whole `lab tavern` that hand went up beside the bar and not down to his belt, his rag was in it in mid-air
// and it jumped 5.5 cm in a frame, his fingertips 3.6 cm into the bar (#1689); the day's watch reads both.
import { keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';

/** what he's sent off to: both ways along the bar, with his rag and without */
const SENT_TO = ['wipeBar', 'plates', 'bottles', 'stoke'];
/** how long after he has left the bar the talk calls him (frames): his
 * hand still beside it, at each step of its swing */
const CALLED_AFTER = [12, 24, 36, 50];
/** and just after he has pushed an ale over, his rag at his belt as he poured */
const CALLED_AFTER_ALE = [12, 20, 28, 40];
/** the frames he's given to pour an ale and push it over, to come to the bar,
 * to leave it, and to settle once he's back at it */
const POURS_IN = 1500, COMES_IN = 1500, LEAVES_IN = 600, SETTLES = 90;

/** What it gives `lab keeperday`. */
export interface CalledBack { lines: string[]; problems: string[] }

/** Him called to the bar, sent off, and called back at each moment of `CALLED_AFTER`; and as he leaves an ale `serve`
 *  asked for. */
export async function calledBack(tv: TavernKeeper, frames: (most: number, done?: () => boolean) => Promise<number>,
  serve: () => void): Promise<CalledBack> {
  const problems: string[] = [];
  let called = 0;
  // (given an ale first: a hero he hasn't served calls him by standing at the bar, and he'd never leave it)
  keeperTalk.toBar = true;
  await frames(COMES_IN, () => tv.doing().step === 'attend');
  keeperTalk.toBar = false;
  serve();
  const poured = await frames(POURS_IN, () => tv.doing().step === 'slide');
  if (poured < 0) problems.push(`called back: he never served the hero (${tv.doing().job}: ${tv.doing().step})`);
  // (his rag laid on the bar and wiped with first: the top he wiped last is the one his hand is kept off)
  tv.setTask('wipeBar');
  await frames(COMES_IN, () => tv.doing().step === 'wipe bar');
  await frames(SETTLES);
  for (const task of SENT_TO) {
    for (const after of CALLED_AFTER) {
      keeperTalk.toBar = true;
      const came = await frames(COMES_IN, () => tv.doing().step === 'attend');
      if (came < 0)
        problems.push(`called back: a talk never brought him to the bar (${tv.doing().job}: ${tv.doing().step})`);
      await frames(SETTLES);
      keeperTalk.toBar = false;
      tv.setTask(task);
      const left = await frames(LEAVES_IN, () => tv.doing().job === task);
      if (left < 0)
        problems.push(`called back: sent to ${task}, he never set off (${tv.doing().job}: ${tv.doing().step})`);
      await frames(after);
      called++;
    }
  }
  for (const task of ['wipeBar', 'plates']) {
    for (const after of CALLED_AFTER_ALE) {
      keeperTalk.toBar = false;
      serve();
      const pushed = await frames(POURS_IN, () => tv.doing().step === 'slide');
      if (pushed < 0) problems.push(`called back: an ale asked for never came (${tv.doing().job}: ${tv.doing().step})`);
      await frames(POURS_IN, () => tv.doing().step !== 'slide');
      tv.setTask(task);
      await frames(after);
      keeperTalk.toBar = true;
      await frames(COMES_IN, () => tv.doing().step === 'attend');
      called++;
    }
  }
  keeperTalk.toBar = false;
  return {
    lines: [
      `called back: ${called} times, ${CALLED_AFTER.join(', ')} frames after he set off to ${SENT_TO.join(', ')}`,
    ],
    problems,
  };
}
