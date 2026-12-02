// `decor`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { DecorOptions } from '../decor';

/** Odo's curios: bought with gear, gone from his shop and at home in the house of records, restocked on time. */
export async function decor(lab: Lab, command: DecorOptions): Promise<Report> {
  const { decor: measure } = await import('../decor');
  return measure(lab, command);
}
