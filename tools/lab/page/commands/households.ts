import type { Lab, Report } from '../lab';
import type { Visits } from '../households';

/** Run the household visit on the lab’s game page. */
export async function households(lab: Lab, options: Visits): Promise<Report> {
  return (await import('../households')).visit(lab, options);
}
