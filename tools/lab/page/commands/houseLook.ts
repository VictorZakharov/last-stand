// The page entry point for `lab houselook`.
import type { Lab, Report } from '../lab';
import type { HouseLookOptions } from '../houseLook';

/** The village's houses pictured from fixed cameras, their paths walked. */
export async function houseLook(lab: Lab, options: HouseLookOptions): Promise<Report> {
  const { lookAtHouses } = await import('../houseLook');
  return lookAtHouses(lab, options);
}
