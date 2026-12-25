// `fightStart`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** What `lab fightstart` asks: the canary begins each run with its arena shown. */
export interface FightStartCommand { canary: boolean }

/** `lab fightstart`: each battleground's run begun, its first frames read as drawn. */
export async function fightStart(lab: Lab, command: FightStartCommand): Promise<Report> {
  const { fightStart: measure } = await import('../fightStart');
  return measure(lab, command.canary);
}
