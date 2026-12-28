// `castleStairs`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleStairsOptions } from '../castleStairs';

/** `lab castlestairs`'s work on the page. */
export async function castleStairs(lab: Lab, command: CastleStairsOptions): Promise<Report> {
  const { castleStairs: measure } = await import('../castleStairs');
  return measure(lab, command);
}
