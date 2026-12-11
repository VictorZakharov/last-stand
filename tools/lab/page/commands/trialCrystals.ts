// `trialCrystals`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialCrystalsOptions } from '../trialCrystals';
import type { Lab, Report } from '../lab';

/** The stone chamber's crystals: rooted, apart, and pictured. */
export async function trialCrystals(lab: Lab, command: TrialCrystalsOptions): Promise<Report> {
  const { trialCrystals: measure } = await import('../trialCrystals');
  return measure(lab, command);
}
