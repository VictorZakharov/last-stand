// `holdFilm`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { HoldFilmOptions } from '../holdFilm';

/** The pause menu's Abandon run held at a slow frame rate, filmed. */
export async function holdFilm(lab: Lab, command: HoldFilmOptions): Promise<Report> {
  const { holdFilm: film } = await import('../holdFilm');
  return film(lab, command);
}
