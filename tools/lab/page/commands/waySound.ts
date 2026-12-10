// `waySound`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { WaySoundOptions } from '../waySounds';
import type { Lab, Report } from '../lab';

/** The Trials' three sounds from files, each placed on the moment it's for. */
export async function waySound(lab: Lab, command: WaySoundOptions): Promise<Report> {
  const { waySounds: measure } = await import('../waySounds');
  return measure(lab, command);
}
