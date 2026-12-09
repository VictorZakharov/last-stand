// `trialStatues`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialStatuesOptions } from '../trialStatues';
import type { Lab, Report } from '../lab';

/** The Wardens carved in the chamber's far wall: their detail, parts and poses. */
export async function trialStatues(lab: Lab, command: TrialStatuesOptions): Promise<Report> {
  const { trialStatues: measure } = await import('../trialStatues');
  return measure(lab, command);
}
