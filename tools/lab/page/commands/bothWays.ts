// `bothWays`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { BothWaysOptions } from '../bothWays';
import type { Lab, Report } from '../lab';

/** A hero's one moment drawn merged and in pieces. */
export async function bothWays(lab: Lab, command: BothWaysOptions): Promise<Report> {
  const { bothWays: measure } = await import('../bothWays');
  return measure(lab, command);
}
