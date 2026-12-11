// `trialFight`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialFightOptions } from '../trialFight';
import type { Lab, Report } from '../lab';

/** The Trial's fight in the stone chamber, begun by the stone's Begin and each attack pictured. */
export async function trialFight(lab: Lab, command: TrialFightOptions): Promise<Report> {
  const { trialFight: measure } = await import('../trialFight');
  return measure(lab, command);
}
