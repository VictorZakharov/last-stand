// `sealedDoor`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { SealedDoorOptions } from '../sealedDoor';
import type { Lab, Report } from '../lab';

/** The sealed Sunken Door's say, a wave short of the Trials and at it. */
export async function sealedDoor(lab: Lab, command: SealedDoorOptions): Promise<Report> {
  const { sealedDoor: measure } = await import('../sealedDoor');
  return measure(lab, command);
}
