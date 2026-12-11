// `trialReward`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialRewardOptions } from '../trialReward';
import type { Lab, Report } from '../lab';

/** The Trial's reward earned once, on its key, the skill it displaced kept. */
export async function trialReward(lab: Lab, command: TrialRewardOptions): Promise<Report> {
  const { trialReward: measure } = await import('../trialReward');
  return measure(lab, command);
}
