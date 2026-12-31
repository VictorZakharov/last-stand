import type { Lab, Report } from '../lab';

/** Run the page’s audio load check. */
export async function audioLoad(lab: Lab): Promise<Report> {
  const { checkAudioLoad } = await import('../audioLoad');
  return checkAudioLoad(lab);
}
