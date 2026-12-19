// `castleHere`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleCommand } from '../castle';

/** `lab castle` (TEST ONLY): the castle's room, its walks, and its GPU time at its views with and without it. */
export async function castleHere(lab: Lab, command: CastleCommand): Promise<Report> {
  const { castle } = await import('../castle');
  return castle(lab, command);
}
