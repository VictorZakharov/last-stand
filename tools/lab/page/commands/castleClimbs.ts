// `castleClimbs`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleClimbsOptions } from '../castleClimbs';

/** `lab castleclimbs`'s work on the page. */
export async function castleClimbs(lab: Lab, command: CastleClimbsOptions): Promise<Report> {
  const { castleClimbs: measure } = await import('../castleClimbs');
  return measure(lab, command);
}
