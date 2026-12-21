// `trialZoom`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { TrialZoomOptions } from '../trialZoom';
import type { Lab, Report } from '../lab';

/** The wheel turned in from where the zoom starts in each place, the Trials' rooms among them. */
export async function trialZoom(lab: Lab, command: TrialZoomOptions): Promise<Report> {
  const { trialZoom: measure } = await import('../trialZoom');
  return measure(lab, command);
}
