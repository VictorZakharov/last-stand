// What `lab keeperday --parts seen` drives of the keeper: he works on with nobody in the room, not posed, and a hero
// walks in on him. His body starts from wherever it was last drawn, or from nothing: at one moment of a day of his the
// whole `lab tavern` met him in mid-stride by the wash tub, his fingers 5 cm in it and his hips sunk 3 cm in the
// first half second, where the runs before had met him at his work (#1689). The day's watch reads every frame of it.
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import { ROOM_TASKS } from './keeperTasksWhole';

/** how often he's walked in on, how long he's left alone before each (frames: the least, and how far apart they are,
 *  off any beat of his work's), and how long he's watched then (the bar's
 * wipe for some strokes of it: its pace is judged
 *  on the average, and cut off as his cloth came down it read 16 cm a second where a whole wipe goes 54) */
const TIMES = 60, ALONE = { least: 40, more: 131, most: 700 }, WATCHED = { any: 100, wipe: 300 };

/** last seen as he turns on the spot by the long table, the turn this far through (%), then walked in on as he comes
 *  round the bar's end to wipe it, this long after (frames: the first, the last and how far apart they are) */
const TURNING = { from: 50, to: 70 }, ROUND_THE_BAR = { first: 430, last: 474, step: 11, watched: 45 };
/** the furthest he may be from his stand by the long table's end (m), and
 * how long he's given to come to his turn there */
const BY_THE_TABLE = 3.4, COMES_TO_TURN = 900;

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

/**
 * Him last seen half way round a turn, and walked in on as he walks a bend: his feet, set to the turned stance he was
 * last given, were left behind him there and his hips sank 15 cm (the day's watch reads them).
 */
export async function seenAfterTurn(
  tv: TavernKeeper,
  frames: (most: number) => Promise<number>,
  alone: (count: number) => void,
  forget: () => void,
): Promise<Seen> {
  let turned = 0, walking = 0, times = 0;
  for (let gone = ROUND_THE_BAR.first; gone <= ROUND_THE_BAR.last; gone += ROUND_THE_BAR.step) {
    times++;
    tv.hop({ x: -1.5, z: 2.6, facing: 0 });
    for (let i = 0; i < COMES_TO_TURN && tv.doing().step !== 'hop wait'; i++) await frames(1);
    tv.setTask('longTable');
    for (let i = 0; i < COMES_TO_TURN && !turningByTable(tv); i++) await frames(1);
    if (turningByTable(tv)) turned++;
    tv.setTask('wipeBar');
    alone(gone);
    forget();
    if (tv.doing().speed > 0.5) walking++;
    await frames(ROUND_THE_BAR.watched);
  }
  const problems = turned === times && walking === times ? []
    : [`seen: of ${times} times, last seen turning ${turned} and walked in on as he walked ${walking}`];
  return { lines: [`seen: last seen half way round a turn, walked in on ${times} times as he walked`], problems };
}

/** Whether he's part-way through his turn on the spot by the long table's end. */
function turningByTable(tv: TavernKeeper): boolean {
  const through = /^pivoting, (\d+)%/.exec(tv.doing().foot);
  const share = through ? Number(through[1]) : 0;
  return tv.keeper()!.root.position.x < -BY_THE_TABLE && share >= TURNING.from && share <= TURNING.to;
}
