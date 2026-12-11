// `trialsCost`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialsCostOptions } from '../trialsCost';
import type { Lab, Report } from '../lab';

/** The Stone Chamber's frame timed on the GPU where the player stands, as a device would draw it. */
export async function trialsCost(lab: Lab, command: TrialsCostOptions): Promise<Report> {
  const { trialsCost: measure } = await import('../trialsCost');
  return measure(lab, command);
}
