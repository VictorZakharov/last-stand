import type { Lab, Report } from '../lab';

/** Run the orb motion check and optionally record it. */
export async function barLiquid(lab: Lab, options: { film: boolean; canary: boolean }): Promise<Report> {
  const { measureLiquid } = await import('../barLiquid');
  return measureLiquid(lab, options);
}
