// `aimLine`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { AimLineOptions } from '../aimLine';

/** `lab aimline`: the ranger's aim line must start on the arrow, whichever bow, through a quick turn. */
export async function aimLine(lab: Lab, command: AimLineOptions): Promise<Report> {
  const { aimLine: measure } = await import('../aimLine');
  return measure(lab, command);
}
