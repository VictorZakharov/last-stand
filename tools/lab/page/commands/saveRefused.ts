// `saveRefused`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { SaveRefusedOptions } from '../saveRefused';

/** A bank with every hero's save refused by the browser: what the player is told, the hero kept till it's stored. */
export async function saveRefused(lab: Lab, command: SaveRefusedOptions): Promise<Report> {
  const { saveRefused: measure } = await import('../saveRefused');
  return measure(lab, command);
}
