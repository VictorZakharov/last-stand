// `trialShots`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialShotsOptions } from '../trialShots';
import type { Lab, Report } from '../lab';

/** The ways to the Trial and back read as shots. */
export async function trialShots(lab: Lab, command: TrialShotsOptions): Promise<Report> {
  const { trialShots: measure } = await import('../trialShots');
  return measure(lab, command);
}
