// `trailEnd`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { TrailEndOptions } from '../trailEnd';

/** `lab trailend`: a skill's swing trail must be gone within a quarter second of the end of its cast. */
export async function trailEnd(lab: Lab, command: TrailEndOptions): Promise<Report> {
  const { trailEnd: measure } = await import('../trailEnd');
  return measure(lab, command);
}
