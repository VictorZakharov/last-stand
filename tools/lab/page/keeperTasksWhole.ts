// The keeper's tasks each done whole, one after another, for `lab tavern` and `lab keeperday`. His day picks his next
// task by itself, and what a run read of him was what that run's day came to: on `main` no hero's run ever saw him look
// over the plates' shelf, and a canary planted there passed or failed by how long he'd spent washing mugs (#1689).
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Found } from './keeperKit';

/** his tasks about the room and at the bar, and his quiet ones behind it
 * (the small table's wipe is none of his day's: a
 *  chessboard stands on it, and his hand, kept off the pieces, hung over his rag) */
export const ROOM_TASKS = ['wipeBar', 'sweep', 'stoke', 'longTable'] as const;
/** Tasks to observe without interrupting the keeper. */
export const QUIET_TASKS = ['lookBottles', 'bottles', 'count', 'checkStock', 'plates', 'cask'] as const;
/** the frames given him to clear one mug left about first, to come to a task's work, and to do it all */
const CLEAR_IN = 2400, COMES_IN = 1500, DONE_IN = 3600;

/** Frames stepped till something is so, at most this many: how many it took, or -1. */
type Frames = (most: number, done?: () => boolean) => Promise<number>;

/** Each task named done from its walk to its last step, every mug left
 * about cleared first (he does that before any). */
export async function tasksWhole(tv: TavernKeeper, frames: Frames, names: readonly string[]): Promise<Found> {
  const lines: string[] = [], problems: string[] = [];
  const about = () => tv.mugs.mugs.filter((mug) => mug.dirty || mug.place.at === 'keeper').length;
  if (await frames(1 + about() * CLEAR_IN, () => about() === 0) < 0) {
    problems.push(`his tasks: ${about()} mugs were never cleared before them`);
  }
  for (const name of names) {
    const doing = () => tv.doing();
    tv.setTask(name);
    const came = await frames(COMES_IN, () => doing().job === name && !!doing().step && !doing().walking);
    if (came < 0) {
      problems.push(`his tasks: he never came to ${name} (${doing().job}: ${doing().step})`);
      continue;
    }
    const took = await frames(DONE_IN, () => doing().job !== name);
    if (took < 0) problems.push(`his tasks: he never finished ${name} (${doing().step})`);
    lines.push(`${name} ${((came + Math.max(0, took)) / 60).toFixed(0)} s`);
  }
  return { lines: [`his tasks, each whole: ${lines.join(', ')}`], problems };
}
