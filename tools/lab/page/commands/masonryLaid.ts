// `masonryLaid`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { MasonryOptions } from '../masonryLaid';
import type { Lab, Report } from '../lab';

/** Every laid wall of the Trials' places read as laid and as drawn. */
export async function masonryLaid(lab: Lab, command: MasonryOptions): Promise<Report> {
  const { masonryLaid: measure } = await import('../masonryLaid');
  return measure(lab, command);
}
