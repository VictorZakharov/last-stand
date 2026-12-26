// What the library's Brother Hollis costs (`lab scholar --cost`): what he's drawn with and what he adds to the room's
// frame (`personCost.ts`), and his pose a frame by the browser's own clock.
import type { Lab } from './lab';
import type { Scholar } from '../../../src/entities/models/scholar';
import { medianOf } from './gpuTurns';
import { drawnSaid, placesCost, type PersonCost } from './personCost';
import { grownOn } from './scholarGrown';

/** how many frames of his loop his pose is timed over */
const POSED = 240;

/** His pose's time a frame, by the browser's clock, over `POSED` frames of his loop. */
async function poseSaid(lab: Lab, scholar: Scholar): Promise<string> {
  const clock = window.__labClock;
  const times: number[] = [];
  const update = scholar.update;
  scholar.update = (...told) => {
    const began = clock.realNow();
    update.apply(scholar, told);
    times.push(clock.realNow() - began);
  };
  try {
    await lab.step(POSED);
  } finally {
    scholar.update = update;
  }
  if (!times.length) return 'his pose: never timed';
  return `his pose a frame: ${medianOf(times).toFixed(3)} ms in the median, ${Math.max(...times).toFixed(2)} at most, `
    + `over ${times.length} frames`;
}

/** `lab scholar --cost`, sat at his table; the canary hides him throughout, which must be found. */
export async function scholarCost(lab: Lab, scholar: Scholar, canary: boolean): Promise<PersonCost> {
  const problems: string[] = [];
  // (in the head grown for him, as the player meets him; main's has none)
  const grown = await grownOn(lab, scholar, problems);
  const joint = scholar.root.getObjectByName('scholar head');
  if (!joint) throw new Error('lab: scholar --cost: he has no head to stand before');
  const him = { root: scholar.root, joint, worn: scholar.worn };
  const lines = [...(grown ? [grown] : []), drawnSaid(him), await poseSaid(lab, scholar)];
  const met = await placesCost(lab, him, canary);
  return { lines: [...lines, ...met.lines], problems: [...problems, ...met.problems] };
}
