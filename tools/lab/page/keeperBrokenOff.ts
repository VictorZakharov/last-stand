// What `lab keeperday --parts brokenoff` drives of the keeper: each of his tasks broken off by a talk at moments all
// through it, his walk there and its work alike, and the same as he goes back to work after an ale. A whole task never
// leaves his hands where a talk does: high at the bottles, under the bar's edge, one hip over the back counter. The
// whole `lab tavern` met a few such moments by chance, one or two new ones a run, each 5 minutes; a sweep of them all
// found 135 (his hands in the counters as he turned in the aisle, his rag taken 31 cm off his belt, #1689), and the
// day's watch reads every frame of it.
import { keeperTalk, type TavernKeeper } from '../../../src/world/tavernKeeper';
import { QUIET_TASKS, ROOM_TASKS } from './keeperTasksWhole';

/** the frames between two moments a task is broken off at, and the last of them: off any beat of his work's own */
const APART = 97, LAST = 420;
/** how long he's given to come to the bar, to begin a task, and to stand there before the next (frames) */
const COMES_IN = 1500, BEGINS_IN = 700, STANDS = 60;

/** What drives him: frames stepped until `done`, and an ale served to the hero and its mug cleared. */
export interface BrokenOffDay {
  frames: (most: number, done?: () => boolean) => Promise<number>;
  serveAndClear: () => Promise<void>;
}

/** What it gives `lab keeperday`. */
export interface BrokenOff { lines: string[]; problems: string[] }

/** Him called to the bar at each moment of every other task: the first, third and so on (`half` 0), or the rest and as
 *  he goes back to work after an ale (1). */
export async function brokenOff(tv: TavernKeeper, day: BrokenOffDay, half: 0 | 1,
  only: readonly string[] | null = null): Promise<BrokenOff> {
  const problems: string[] = [];
  let times = 0;
  const called = async () => {
    keeperTalk.toBar = true;
    const came = await day.frames(COMES_IN, () => tv.doing().step === 'attend');
    if (came < 0)
      problems.push(`broken off: a talk never brought him to the bar (${tv.doing().job}: ${tv.doing().step})`);
    await day.frames(STANDS);
    keeperTalk.toBar = false;
    times++;
  };
  // (served first: a hero he hasn't served calls him by standing at the bar, and he'd never leave it)
  await called();
  await day.serveAndClear();
  const tasks = [...new Set([...ROOM_TASKS, ...QUIET_TASKS])];
  for (const [nth, task] of tasks.entries()) {
    if (nth % 2 !== half || (only && !only.includes(task))) continue;
    // (each task's moments a little on from the last's, so they don't all fall on one of his steps)
    for (let after = (nth * APART) / tasks.length; after < LAST; after += APART) {
      tv.dropTasks();
      tv.setTask(task);
      const began = await day.frames(BEGINS_IN, () => tv.doing().job === task);
      if (began < 0) problems.push(`broken off: he never began ${task} (${tv.doing().job}: ${tv.doing().step})`);
      await day.frames(Math.round(after));
      await called();
    }
  }
  for (let after = 0; half === 1 && !only && after < LAST; after += APART) {
    await day.serveAndClear();
    await day.frames(after);
    await called();
  }
  return {
    lines: [
      `broken off: ${times} times, every other of ${tasks.length} tasks every ${APART} frames through` +
      `${half ? ', and after an ale' : ''}`,
    ],
    problems,
  };
}
