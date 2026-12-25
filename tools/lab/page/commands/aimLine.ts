// `aimLine`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { AimLineOptions } from '../aimLine';

/** `lab aimline`: a drawn shot's aim line in each view, its pixels along the path it was asked for. */
export async function aimLine(lab: Lab, command: AimLineOptions): Promise<Report> {
  const { aimLine: aimLineRounds } = await import('../aimLine');
  return aimLineRounds(lab, command);
}
