// Play the practice deal and check what each network seat receives.
import type { Lab, Report } from '../lab';

/** Play a practice deal and inspect the information available to each seat. */
export async function wordwatch(
  lab: Lab,
  options: { service: boolean; film: boolean; canary: boolean }
): Promise<Report> {
  return (await import('../wordwatch')).watch(lab, options);
}
