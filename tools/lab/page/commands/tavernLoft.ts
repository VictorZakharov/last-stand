// The page entry point for `lab tavernloft`.
import type { Lab, Report } from '../lab';
import type { LoftPart } from '../tavernLoft';

/** The Ember & Oak's upper floor walked and pictured. */
export async function tavernLoft(lab: Lab,
  options: { canary: boolean; parts: LoftPart[]; film: boolean }): Promise<Report> {
  const { tavernLoft: measure } = await import('../tavernLoft');
  return measure(lab, options);
}
