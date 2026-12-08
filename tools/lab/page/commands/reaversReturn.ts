// `reaversReturn`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { ReaversReturnOptions } from '../reaversReturn';

/** `lab reaversreturn`: the warrior's weapon thrown at foes along its flight, each counted as struck, and caught. */
export async function reaversReturn(lab: Lab, command: ReaversReturnOptions): Promise<Report> {
  const { reaversReturn: measure } = await import('../reaversReturn');
  return measure(lab, command);
}
