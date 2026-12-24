// The page entry point for `lab bowaim`.
import type { Lab, Report } from '../lab';
import type { BowAimOptions } from '../bowAim';

/** The aim, the shot's line and the arrow held to one another on the screen. */
export async function bowAim(lab: Lab, options: BowAimOptions): Promise<Report> {
  const { measureBowAim } = await import('../bowAim');
  return measureBowAim(lab, options);
}
