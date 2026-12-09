// `trialBegin`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialBeginOptions } from '../trialBegin';
import type { Lab, Report } from '../lab';

/** Nothing of the Trial's fight before Begin and his arrival in the Deep. */
export async function trialBegin(lab: Lab, command: TrialBeginOptions): Promise<Report> {
  const { trialBegin: measure } = await import('../trialBegin');
  return measure(lab, command);
}
