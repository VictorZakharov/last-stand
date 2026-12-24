// The page entry point for `lab villagelife`.
import type { Lab, Report } from '../lab';
import type { VillageLifeOptions } from '../villageLife';

/** The village's watchtowers climbed, its animals watched, its props pictured. */
export async function villageLife(lab: Lab, options: VillageLifeOptions): Promise<Report> {
  const { villageLives } = await import('../villageLife');
  return villageLives(lab, options);
}
