// `mapWalk`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { MapWalkOptions } from '../mapWalk';

/** `lab mapwalk`'s work on the page. */
export async function mapWalk(lab: Lab, command: MapWalkOptions): Promise<Report> {
  const { mapWalk: measure } = await import('../mapWalk');
  return measure(lab, command);
}
