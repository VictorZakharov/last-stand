import type { Lab, Report } from '../lab';

/** Check the artwork shown in game dialogs. */
export async function dialogArt(lab: Lab, options: { canary: boolean; film: boolean }): Promise<Report> {
  return (await import('../dialogArt')).checkDialogArt(lab, options);
}
