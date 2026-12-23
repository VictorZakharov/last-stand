// `stillRooms`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** The hall of heroes' lights baked against each worked out at every pixel. */
export async function stillRooms(lab: Lab, command: { canary: boolean }): Promise<Report> {
  const { stillRooms: measure } = await import('../stillRooms');
  return measure(lab, command);
}
