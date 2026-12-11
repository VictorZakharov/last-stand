// `guardianWake`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { GuardianWakeOptions } from '../guardianWake';
import type { Lab, Report } from '../lab';

/** What wakes the Deepstone Guardian kneeling behind the stone: nearness, a shot, every Sentinel down. */
export async function guardianWake(lab: Lab, command: GuardianWakeOptions): Promise<Report> {
  const { guardianWake: measure } = await import('../guardianWake');
  return measure(lab, command);
}
