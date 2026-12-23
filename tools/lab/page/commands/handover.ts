// `handover`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { HandoverOptions } from '../handover';

/** The fight's server gone with its last word not shown yet: all of it must have happened in the game it leaves. */
export async function handover(lab: Lab, command: HandoverOptions): Promise<Report> {
  const { handover: measure } = await import('../handover');
  return measure(lab, command);
}
