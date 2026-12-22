// `solids`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { SolidsOptions } from '../solids';

/** `lab solids`: whether what keeps bodies off in each room is what's drawn there. */
export async function solids(lab: Lab, command: SolidsOptions): Promise<Report> {
  const { solidsCheck } = await import('../solids');
  return solidsCheck(lab, command);
}
