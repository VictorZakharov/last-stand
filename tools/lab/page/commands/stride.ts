// `stride`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { StrideOptions } from '../stride';

/**
 * `lab stride`: the hero's run as a body in motion: his planted feet's slide, any joint that snaps, the loop's end
 * against its start, how steady his head is, and how each arm follows through; or the runs filmed.
 */
export async function stride(lab: Lab, command: StrideOptions): Promise<Report> {
  const { stride: measured } = await import('../stride');
  const report = await measured(lab, command);
  return { text: report.lines.join('\n'), problems: report.problems, moments: report.moments };
}
