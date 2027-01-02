// The page entry point for `lab villageabove`.
import type { Lab, Report } from '../lab';
import type { VillageAboveOptions } from '../villageAbove';

/** The village pictured from fixed cameras. */
export async function villageAbove(lab: Lab, options: VillageAboveOptions): Promise<Report> {
  const { villageFromAbove } = await import('../villageAbove');
  return villageFromAbove(lab, options);
}
