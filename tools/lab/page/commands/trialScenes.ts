// `trialScenes`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialScenesOptions } from '../trialScenes';
import type { Lab, Report } from '../lab';

/** The Hollis key scene and the victory scene, played and read. */
export async function trialScenes(lab: Lab, command: TrialScenesOptions): Promise<Report> {
  const { trialScenes: measure } = await import('../trialScenes');
  return measure(lab, command);
}
