// `trialCamera`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialCameraOptions } from '../trialCamera';
import type { Lab, Report } from '../lab';

/** Every Trials cutscene's camera read frame by frame. */
export async function trialCamera(lab: Lab, command: TrialCameraOptions): Promise<Report> {
  const { trialCamera: measure } = await import('../trialCamera');
  return measure(lab, command);
}
