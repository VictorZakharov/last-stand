import type { Lab, Report } from '../lab';

/** Exercise Wordwatch at the home table. */
export async function wordwatchhome(
  lab: Lab,
  options: { film: boolean; canary: boolean; reactions?: boolean }
): Promise<Report> {
  return (await import('../wordwatch')).homeWatch(lab, options);
}
