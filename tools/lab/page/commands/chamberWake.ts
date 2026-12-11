// `chamberWake`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { ChamberWakeOptions } from '../chamberWake';
import type { Lab, Report } from '../lab';

/** The chamber asleep, the beam on the song's hit, the waking shot by shot, the chamber awake and its tricks. */
export async function chamberWake(lab: Lab, command: ChamberWakeOptions): Promise<Report> {
  const { chamberWake: measure } = await import('../chamberWake');
  return measure(lab, command);
}
