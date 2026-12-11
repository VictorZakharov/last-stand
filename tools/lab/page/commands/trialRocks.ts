// `trialRocks`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialRocksOptions } from '../trialRocks';
import type { Lab, Report } from '../lab';

/** The Trial's loose rock on its floor. */
export async function trialRocks(lab: Lab, command: TrialRocksOptions): Promise<Report> {
  const { trialRocks: measure } = await import('../trialRocks');
  return measure(lab, command);
}
