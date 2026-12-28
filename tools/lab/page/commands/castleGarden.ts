// `castleGarden`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleGardenOptions } from '../castleGarden';

/** `lab castlegarden`'s work on the page. */
export async function castleGarden(lab: Lab, command: CastleGardenOptions): Promise<Report> {
  const { castleGarden: measure } = await import('../castleGarden');
  return measure(lab, command);
}
