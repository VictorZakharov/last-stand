// `swallow`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { SwallowOptions } from '../swallow';

/** `lab swallow`: Hollow Star cast at a husk, a brute and an elite husk, each followed into the core; a foe drawn out
 *  while far from it, a jump between frames, a flat body or one never drawn out are problems. */
export async function swallow(lab: Lab, command: SwallowOptions): Promise<Report> {
  const { swallow: measure } = await import('../swallow');
  return measure(lab, command);
}
