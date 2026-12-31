// What `lab keeperday --parts starts` drives of the keeper: the bar wiped
// past its cask and the poker fetched, each from
// several of his other work, so begun from either end of the bar and at
// another beat of his stroke or another way to the
// fire. His day comes to each from one place alone: every hero's whole
// `lab tavern` met a towel 2 cm in the cask's stand
// and a hand pulled back 5 cm in a frame from the poker, where each task by itself was clean (#1689). The day's watch
// reads every frame of it.
import type { TavernKeeper } from '../../../src/world/tavernKeeper';

/** what he comes from, one after the other, and what he's sent to from each */
const COMES_FROM = ['count', 'bottles', 'lookBottles', 'cask', 'longTable', 'checkStock', 'plates', 'smallTable'];
const SENT_TO = ['wipeBar', 'stoke'];
/** how far into what he comes from he's sent on (frames): the first time, and how much further each time after */
const AFTER = { first: 60, more: 41 };
/** how long he's given for the work he's sent to, his walk there with it (frames) */
const DONE_IN = 2400;

/** What it gives `lab keeperday`. */
export interface Starts { lines: string[]; problems: string[] }

/** Him sent to each of `SENT_TO` from each of `COMES_FROM`. */
export async function startsFrom(
  tv: TavernKeeper,
  frames: (most: number, done?: () => boolean) => Promise<number>,
): Promise<Starts> {
  const problems: string[] = [];
  let times = 0;
  for (const task of SENT_TO) {
    for (const from of COMES_FROM) {
      tv.setTask(from);
      await frames(AFTER.first + AFTER.more * (times % COMES_FROM.length));
      tv.setTask(task);
      let began = false;
      const done = await frames(DONE_IN, () => {
        const at = tv.doing().job === task;
        began ||= at;
        return began && !at;
      });
      if (done < 0) problems.push(`starts: ${task} from ${from} wasn't done (${tv.doing().job}: ${tv.doing().step})`);
      times++;
    }
  }
  const lines = [`starts: ${SENT_TO.join(' and ')} begun ${times} times, from ${COMES_FROM.join(', ')}`];
  return { lines, problems };
}
