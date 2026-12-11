// `ruinsWake`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { RuinsWakeOptions } from '../ruinsWake';
import type { Lab, Report } from '../lab';

/** The ruins dormant till the Sunken Key turns, its cutscene shot by shot, and the ruins woken. */
export async function ruinsWake(lab: Lab, command: RuinsWakeOptions): Promise<Report> {
  const { ruinsWake: measure } = await import('../ruinsWake');
  return measure(lab, command);
}
