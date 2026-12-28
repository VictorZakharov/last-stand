// `castleStands`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleStandsOptions } from '../castleStands';

/** `lab castlestands`'s work on the page. */
export async function castleStands(lab: Lab, command: CastleStandsOptions): Promise<Report> {
  const { castleStands: measure } = await import('../castleStands');
  return measure(lab, command);
}
