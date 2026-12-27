// A bow used as a close weapon (#904).
import type { Lab, Report } from '../lab';
import type { CutOptions } from '../limbcut';

/** Play a single attack in a group, counting only hits on the intended side of the bow. */
export async function limbcut(lab: Lab, options: CutOptions): Promise<Report> {
  const { playCut } = await import('../limbcut');
  return playCut(lab, options);
}
