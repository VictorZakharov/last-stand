// `hornFilm`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { HornFilmOptions } from '../hornFilm';
import type { Lab, Report } from '../lab';

/** The film of Odo's memory, held shot by shot, or played. */
export async function hornFilm(lab: Lab, command: HornFilmOptions): Promise<Report> {
  const { hornFilm: measure } = await import('../hornFilm');
  return measure(lab, command);
}
