import type { Lab, Report } from '../lab';
import type { Visits } from '../households';

export async function households(lab: Lab, options: Visits): Promise<Report> {
  return (await import('../households')).visit(lab, options);
}
