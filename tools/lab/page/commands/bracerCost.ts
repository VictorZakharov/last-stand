// The ranger's accessories at Very Low, both versions at the same instant.
import type { Lab, Report } from '../lab';

export interface BracerOptions {
  view: 'first' | 'third' | 'top';
  canary: boolean;
}

export async function bracerCost(lab: Lab, options: BracerOptions): Promise<Report> {
  const { compareLeather } = await import('../bracerCost');
  return compareLeather(lab, options);
}
