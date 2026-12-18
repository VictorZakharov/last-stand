// `ladderLook`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { LadderOptions } from '../ladderLook';

/** `lab ladder`: the hero at each height whole and on every rung of the ladder, the rung picked held near whole. */
export async function ladderLook(lab: Lab, command: LadderOptions): Promise<Report> {
  const { ladderLook: measure } = await import('../ladderLook');
  return measure(lab, command);
}
