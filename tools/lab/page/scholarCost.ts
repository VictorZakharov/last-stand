// What the library's Brother Hollis costs (`lab scholar --cost`): what he's drawn with and what he adds to the room's
// frame, and his pose a frame by the browser's own clock (`personCost.ts`).
import type { Lab } from './lab';
import type { Scholar } from '../../../src/entities/models/scholar';
import { drawnSaid, placesCost, poseSaid, type PersonCost } from './personCost';
import { grownOn } from './scholarGrown';

/** `lab scholar --cost`, sat at his table; the canary hides him throughout, which must be found. */
export async function scholarCost(lab: Lab, scholar: Scholar, canary: boolean): Promise<PersonCost> {
  const problems: string[] = [];
  // (in the head grown for him, as the player meets him; main's has none)
  const grown = await grownOn(lab, scholar, problems);
  const joint = scholar.root.getObjectByName('scholar head');
  if (!joint) throw new Error('lab: scholar --cost: he has no head to stand before');
  const him = { root: scholar.root, joint, worn: scholar.worn };
  const lines = [...(grown ? [grown] : []), drawnSaid(him), await poseSaid(lab, scholar, 'update')];
  const met = await placesCost(lab, him, canary);
  return { lines: [...lines, ...met.lines], problems: [...problems, ...met.problems] };
}
