import type { Lab, Report } from '../lab';

/** Watch the end of a full order, including a pass down each edge and off the rack into the straw. */
export async function forge(
  lab: Lab, options: { canary: boolean; film: boolean; packing: boolean; dialogue: boolean },
): Promise<Report> {
  return (await import('../villageForge')).watchForge(lab, options);
}
