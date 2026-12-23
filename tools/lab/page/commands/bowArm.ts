// The page entry point for `lab bowarm`.
import type { Lab, Report } from '../lab';
import type { BowArmOptions } from '../bowArm';

/** Follow the ranger's arms through the eyes. */
export async function bowArm(lab: Lab, options: BowArmOptions): Promise<Report> {
  const { measureBowArm } = await import('../bowArm');
  return measureBowArm(lab, options);
}
