import type { Lab, Report } from '../lab';

/** Run the camera glide through the hall of heroes. */
export async function hallGlide(lab: Lab, command: { film: boolean; canary: boolean }): Promise<Report> {
  const { glide } = await import('../hallGlide');
  return glide(lab, command);
}
