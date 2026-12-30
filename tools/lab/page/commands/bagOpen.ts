// `bagOpen`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { BagOpenOptions } from '../bagOpen';

/** `lab bagopen`: the frame the bag opens or shuts in, by its parts, against a quiet frame. */
export async function bagOpen(lab: Lab, command: BagOpenOptions & { scroll?: boolean }): Promise<Report> {
  if (command.scroll) return (await import('../bagScroll')).bagScroll(lab, command.canary);
  const { bagOpen: measure } = await import('../bagOpen');
  return measure(lab, command);
}
