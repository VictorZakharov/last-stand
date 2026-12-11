// `daisRepeat`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { DaisRepeatOptions } from '../daisRepeat';

/** `lab daisrepeat`: how much each biome's dais repeats itself, from above. */
export async function daisRepeat(lab: Lab, command: DaisRepeatOptions): Promise<Report> {
  const { daisRepeat: measure } = await import('../daisRepeat');
  return measure(lab, command);
}
