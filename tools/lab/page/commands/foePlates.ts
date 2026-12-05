// `foePlates`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { FoePlatesOptions } from '../foePlates';

/** `lab foeplates`: every foe's plate flat and judged, then the plate in the library where the player reads it. */
export async function foePlates(lab: Lab, command: FoePlatesOptions): Promise<Report> {
  const { foePlates: measure } = await import('../foePlates');
  return measure(lab, command);
}
