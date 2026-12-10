// `colossusForm`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';

/** The warrior's Colossus Form cast and played out: its growth, what it changes, its steps, its end. */
export async function colossusForm(lab: Lab, command: import('../colossusForm').ColossusFormOptions): Promise<Report> {
  const { colossusForm: measure } = await import('../colossusForm');
  return measure(lab, command);
}
