// `castleSwitch`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { CastleSwitchOptions } from '../castleSwitch';

/** `lab castleswitch`'s work on the page. */
export async function castleSwitch(lab: Lab, command: CastleSwitchOptions): Promise<Report> {
  const { castleSwitch: measure } = await import('../castleSwitch');
  return measure(lab, command);
}
