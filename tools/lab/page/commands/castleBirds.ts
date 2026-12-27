// `castleBirds`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleBirdsOptions } from '../castleBirds';

/** `lab castlebirds`'s work on the page. */
export async function castleBirds(lab: Lab, command: CastleBirdsOptions): Promise<Report> {
  const { castleBirds: measure } = await import('../castleBirds');
  return measure(lab, command);
}
