// `attic`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { AtticOptions } from '../attic';
import type { Lab, Report } from '../lab';

/** The hall's ladder climbed, and the attic. */
export async function attic(lab: Lab, command: AtticOptions): Promise<Report> {
  const { attic: measure } = await import('../attic');
  if (!command.film) return measure(lab, command);
  const { filmed } = await import('../atticFilm');
  return filmed(lab, () => measure(lab, command));
}
