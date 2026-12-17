import type { Lab, Report } from '../lab';

export async function wordwatchhome(lab: Lab, options: { film: boolean; canary: boolean }): Promise<Report> {
  return (await import('../wordwatch')).homeWatch(lab, options);
}
