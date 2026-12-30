// `stopping`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { StoppingOptions } from '../stopping';

/** `lab stopping`: what a full and a half drawn shot does to a foe by its power, the foe's size and the part struck. */
export async function stopping(lab: Lab, command: StoppingOptions): Promise<Report> {
  const { stopping: measure } = await import('../stopping');
  return measure(lab, command);
}
