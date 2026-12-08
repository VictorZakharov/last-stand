import type { Lab, Report } from '../lab';

/** `lab hushed`: every charge's sound let go as the effects are cleared mid-cast. */
export async function heldSounds(lab: Lab, args: { canary?: boolean }): Promise<Report> {
  const { checkHeldSounds } = await import('../heldSounds');
  return checkHeldSounds(lab, args.canary === true);
}
