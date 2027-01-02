import type { Lab, Report } from '../lab';

/** Buy one piece in an isolated slot and follow the actual courier. */
export async function courier(
  lab: Lab, options: { film: boolean; canary: boolean; furniture: boolean },
): Promise<Report> {
  return (await import('../homeCourier')).followParcel(lab, options);
}
