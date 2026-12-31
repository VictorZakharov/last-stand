// The page entry point for `lab roomviews`.
import type { Lab, Report } from '../lab';
import type { RoomViewsOptions } from '../roomViews';

/** A house's room pictured from its named eyes. */
export async function roomViews(lab: Lab, options: RoomViewsOptions): Promise<Report> {
  const { roomViews: measure } = await import('../roomViews');
  return measure(lab, options);
}
