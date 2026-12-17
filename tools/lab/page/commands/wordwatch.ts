// Play the practice deal and check what each network seat receives.
import type { Lab, Report } from '../lab';

export async function wordwatch(lab: Lab, options: { home: boolean; film: boolean; canary: boolean }): Promise<Report> {
  return (await import('../wordwatch')).watch(lab, options);
}
