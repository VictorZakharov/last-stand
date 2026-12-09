// `runesOnStone`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { RunesOptions } from '../runesOnStone';
import type { Lab, Report } from '../lab';

/** Every rune laid on a stone read against the stone under it. */
export async function runesOnStone(lab: Lab, command: RunesOptions): Promise<Report> {
  const { runesOnStone: measure } = await import('../runesOnStone');
  return measure(lab, command);
}
