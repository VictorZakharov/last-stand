// `trials`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialsOptions } from '../trials';
import type { Lab, Report } from '../lab';

/** The way into the Trials walked: the ruins, the crack shut and open, Hollis's offer, the chamber and its stone. */
export async function trials(lab: Lab, command: TrialsOptions): Promise<Report> {
  const { trials: measure } = await import('../trials');
  return measure(lab, command);
}
