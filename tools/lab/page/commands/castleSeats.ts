// `castleSeats`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleSeatsOptions } from '../castleSeats';

/** `lab castleseats`'s work on the page. */
export async function castleSeats(lab: Lab, command: CastleSeatsOptions): Promise<Report> {
  const { castleSeats: measure } = await import('../castleSeats');
  return measure(lab, command);
}
