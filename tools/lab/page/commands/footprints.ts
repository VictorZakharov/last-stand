// `footprints`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { FootprintsOptions } from '../footprints';

/** `lab footprints`: whether each seat's circles cover what's drawn of it. */
export async function footprints(lab: Lab, command: FootprintsOptions): Promise<Report> {
  const { footprintsCheck } = await import('../footprints');
  return footprintsCheck(lab, command);
}
