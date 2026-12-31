// What `lab keeperday --parts alewaits` reads of the keeper asked for an
// ale in the middle of his work: how long till it
// stands on the bar, by what he was at. His work is broken off for it, but a tool in his hand goes back to its corner
// first, and the broom's is the far end of his aisle: `lab tavern` gave
// every ale 15 s, and failed the runs in which its
// hero on a bar stool happened to ask as he set off with the broom (#1689's leftovers).
import { KEEPER_CALLS, type TavernKeeper } from '../../../src/world/tavernKeeper';

/** the longest an ale may take from any of his work (s): what `lab tavern` waits for one, too */
export const ALE_WAITS_MOST = 25;
/** the moments he's asked at: the task he's sent to, the step he's on by then, and the frames into it */
const ASKED_AT: readonly (readonly [task: string, step: string, after: number])[] = [
  ['sweep', 'fetch broom', 5],
  ['sweep', 'fetch broom', 45],
  ['sweep', 'sweep', 10],
  ['sweep', 'sweep', 200],
  ['sweep', 'put back broom', 5],
  ['stoke', 'fetch poker', 45],
  ['stoke', 'stoke fire', 60],
  ['longTable', 'wipe table', 60],
  ['bottles', 'tidy bottles', 30],
  ['wipeBar', 'wipe bar', 30],
  ['plates', 'study plates', 30],
];
/** the frames given him to come to that step, and to bring the ale at all */
const COMES_IN = 2400, BRINGS_IN = 3600;

/** What drives him: frames stepped until `done` (how many, or -1), an ale asked for, and the bar cleared after. */
export interface AleWaitsDay {
  frames: (most: number, done?: () => boolean) => Promise<number>;
  ask: () => void;
  clear: () => Promise<void>;
}

/** What it gives `lab keeperday`. */
export interface AleWaits { lines: string[]; problems: string[] }

/** An ale asked for at each of `ASKED_AT`, timed; `canary` has it wait for his work to be done. */
export async function aleWaits(tv: TavernKeeper, day: AleWaitsDay, canary: boolean): Promise<AleWaits> {
  const waits: string[] = [], problems: string[] = [];
  const served = () => tv.mugs.mugs.some((mug) => mug.place.at === 'bar' && mug.full > 0.5 && !mug.dirty);
  let late = 0;
  KEEPER_CALLS.askedAfterWork = canary;
  try {
    for (const [task, step, after] of ASKED_AT) {
      tv.dropTasks();
      tv.setTask(task);
      if (await day.frames(COMES_IN, () => tv.doing().step === step) < 0) {
        problems.push(`ale waits: sent to ${task}, he never came to ${step} (${tv.doing().job}: ${tv.doing().step})`);
        continue;
      }
      await day.frames(after);
      day.ask();
      const brought = await day.frames(BRINGS_IN, served), wait = brought / 60;
      waits.push(`${step} +${(after / 60).toFixed(1)} s: ${brought < 0 ? 'never' : `${wait.toFixed(1)} s`}`);
      if (brought < 0 || wait > ALE_WAITS_MOST) {
        late++;
        const took = brought < 0 ? 'never came' : `took ${wait.toFixed(1)} s`;
        if (!canary)
          problems.push(`ale waits: asked for as he was at ${step}, it ${took} (at most ${ALE_WAITS_MOST} s)`);
      }
      await day.clear();
    }
  } finally {
    KEEPER_CALLS.askedAfterWork = false;
  }
  if (canary && !late) problems.push('ale waits canary: an ale that waited for his work to be done went unseen');
  const caught = canary && late ? [`ale waits canary: caught ${late} ales kept waiting for his work`] : [];
  return { lines: [`ale waits, asked for in the middle of his work: ${waits.join('; ')}`, ...caught], problems };
}
