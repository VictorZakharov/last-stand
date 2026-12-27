// The ranger's accessories at Very Low, both versions at the same instant.
import type { Lab, Report } from '../lab';

/** Choose a camera and whether the comparison should deliberately leave the texture maps in place. */
export interface BracerOptions {
  view: 'first' | 'third' | 'top';
  canary: boolean;
}

/** Load the measurement only on pages running the leather comparison. */
export async function bracerCost(lab: Lab, options: BracerOptions): Promise<Report> {
  const { compareLeather } = await import('../bracerCost');
  return compareLeather(lab, options);
}
