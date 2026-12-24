// What `lab keeperday --parts seen` drives of the keeper: he works on with nobody in the room, not posed, and a hero
// walks in on him. His body starts from wherever it was last drawn, or from nothing: at one moment of a day of his the
// whole `lab tavern` met him in mid-stride by the wash tub, his fingers 5 cm in it and his hips sunk 3 cm in the
// first half second, where the runs before had met him at his work (#1689). The day's watch reads every frame of it.
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { ROOM_TASKS } from './keeperTasksWhole';

/** how often he's walked in on, how long he's left alone before each (frames: the least, and how far apart they are,
 *  off any beat of his work's), and how long he's watched then (the bar's wipe for some strokes of it: its pace is judged
 *  on the average, and cut off as his cloth came down it read 16 cm a second where a whole wipe goes 54) */
const TIMES = 60, ALONE = { least: 40, more: 131, most: 700 }, WATCHED = { any: 100, wipe: 300 };

/** What it gives `lab keeperday`. */
export interface Seen { lines: string[]; problems: string[] }

/** Him left alone and walked in on, again and again. `alone` steps him unseen, `forget` has the watch begin afresh. */
export async function seenAgain(
  tv: TavernKeeper,
  frames: (most: number) => Promise<number>,
  alone: (count: number) => void,
  forget: () => void,
): Promise<Seen> {
  let walking = 0;
  for (let time = 0; time < TIMES; time++) {
    const task = ROOM_TASKS[time % ROOM_TASKS.length];
    tv.setTask(task);
    alone(ALONE.least + ((time * ALONE.more) % ALONE.most));
    forget();
    if (tv.doing().speed > 0.5) walking++;
    await frames(task === 'wipeBar' ? WATCHED.wipe : WATCHED.any);
  }
  const problems = walking ? [] : ['seen: he was never walked in on as he walked'];
  return { lines: [`seen: walked in on ${TIMES} times, ${walking} of them as he walked`], problems };
}
