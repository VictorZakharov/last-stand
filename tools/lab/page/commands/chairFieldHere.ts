// `chairFieldHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { ChairFieldCommand } from '../chairField';

/** `lab chairfield` (TEST ONLY): the chair field's GPU time at Skyline's views, with and without it. */
export async function chairFieldHere(lab: Lab, command: ChairFieldCommand): Promise<Report> {
  const { chairField } = await import('../chairField');
  return chairField(lab, command);
}
