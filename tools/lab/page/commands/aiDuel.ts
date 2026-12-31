import type { Lab, Report } from '../lab';
import type { DuelOptions } from '../aiDuel';

/** Load the War Table checks only when a duel is requested. */
export async function aiDuel(lab: Lab, options: DuelOptions): Promise<Report> {
  return (await import('../aiDuel')).playDuels(lab, options);
}
