// The browser side of lab interrupt.
import type { Lab, Report } from '../lab';

/** Run the attack checks on the lab clock. */
export async function interrupt(lab: Lab, options: { canary: boolean }): Promise<Report> {
  const { checkInterrupts } = await import('../interrupt');
  return checkInterrupts(lab, options.canary);
}
