// `domCalls`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { DomCallsOptions } from '../domCalls';

/** `lab domcalls`: the DOM calls a frame of play makes, in a fight and in the village, held to a budget. */
export async function domCalls(lab: Lab, command: DomCallsOptions): Promise<Report> {
  const measure = await import('../domCalls');
  return measure.domCalls(lab, command);
}
