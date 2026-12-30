import type { BootFixture } from '../bootGpu';
import type { Lab, Report } from '../lab';

/** Load the budget only in the cold-boot measurement. */
export async function bootGpu(lab: Lab, fixture: BootFixture): Promise<Report> {
  const { bootReport } = await import('../bootGpu');
  return bootReport(lab, fixture);
}
