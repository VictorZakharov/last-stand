// `poseCheck`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { PoseCheckOptions } from '../poseCheck';

/** `lab posecheck`: every plain pose made by the pose worker and on the page, compared. */
export async function poseCheck(lab: Lab, options: PoseCheckOptions): Promise<Report> {
  const { poseCheck: check } = await import('../poseCheck');
  return check(lab, options);
}
