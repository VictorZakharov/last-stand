// Brother Hollis squaring a row of books (`lab scholar`): the books of it that stand out of line pushed home, read from
// what the shelves draw. He held his hands on a row's spines and no book of it moved (from a review of his films), and
// at a row's far ends his hands were folded back on his wrists.
import { roundsPlant, type Rounds } from '../../../src/world/scholarRounds';
import type { PileSeen } from './scholarPile';
import { pileProblems } from './scholarPile';

/** the fewest books he pushes home of a row he goes to square */
const PUSHED_LEAST = 3;

/** A round's books pushed home, as its line says them. */
export const pushedLine = (pushed: number): string => `${pushed} books standing out of line pushed home`;

/** What's wrong with a row squared: too few of its books moved. */
export function pushedProblems(where: string, pushed: number): string[] {
  if (pushed >= PUSHED_LEAST) return [];
  return [`rounds (${where}): he pushed ${pushed} books home squaring a row (at least ${PUSHED_LEAST})`];
}

/** The canary: a row squared with no book of it moved, by `play` (one squaring, how many books it pushed home). */
export async function pushedCanary(play: () => Promise<number>): Promise<{ lines: string[]; problems: string[] }> {
  roundsPlant.idle = true;
  let pushed: number;
  try {
    pushed = await play();
  } finally {
    roundsPlant.idle = false;
  }
  const caught = pushedProblems('canary', pushed).length > 0;
  const said = `${caught ? 'caught' : 'went unseen'} (${pushed} pushed home)`;
  return { lines: [`canary: a row squared with no book of it moved ${said}`], problems: caught ? []
    : ['rounds: the canary\'s row squared by idle hands went unseen'] };
}

/**
 * Every row he can square, swept: at each spot he can walk to, its lowest row with books out of line and its highest,
 * each squared by `play` and read as his rounds are (his wrists, his arms clear of the case).
 */
export async function rowsSquared(
  rounds: Rounds,
  play: () => Promise<{ pushed: number; pile: PileSeen }>,
  mine: (spot: unknown, k: number) => boolean = () => true,
): Promise<{ lines: string[]; problems: string[]; rows: number }> {
  const problems: string[] = [];
  const reachable = rounds.spots.map((spot, at) => ({ spot, at })).filter(({ spot }) => spot.reachable).filter(mine);
  let rows = 0;
  let books = 0;
  try {
    for (const { at } of reachable) {
      for (const high of [false, true]) {
        roundsPlant.takeAt = { spot: at, high };
        const { pushed, pile } = await play();
        // (no row of this spot's to square)
        if (!pushed) continue;
        const where = `squaring, spot ${at} ${high ? 'high' : 'low'}`;
        rows++;
        books += pushed;
        problems.push(...pushedProblems(where, pushed), ...pileProblems(where, pile));
      }
    }
  } finally {
    roundsPlant.takeAt = null;
  }
  return { rows, lines: [`rows squared: ${rows}, at ${reachable.length} spots, ${books} books pushed home`], problems };
}
