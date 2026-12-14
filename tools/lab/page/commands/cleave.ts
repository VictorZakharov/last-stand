// The warrior's basic attack, played on the lab's clock.
import type { Lab, Report } from '../lab';
import type { CleaveOptions } from '../cleave';

/** Check both finishes and how the player reaches them. */
export async function cleave(lab: Lab, command: CleaveOptions): Promise<Report> {
  const { measureCleave } = await import('../cleave');
  return measureCleave(lab, command);
}
