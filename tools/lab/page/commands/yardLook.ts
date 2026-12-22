// The page entry point for `lab yardlook`.
import type { Lab, Report } from '../lab';
import type { YardLookOptions } from '../yardLook';

/** The training yard pictured from its fixed cameras, its dressing's cost counted. */
export async function yardLook(lab: Lab, options: YardLookOptions): Promise<Report> {
  const { lookAtYard } = await import('../yardLook');
  return lookAtYard(lab, options);
}
