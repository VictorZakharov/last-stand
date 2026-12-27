import type { Lab, Report } from '../lab';

/** Load the budget only in the cold-boot measurement. */
export async function bootGpu(lab: Lab, { canary }: { canary: boolean }): Promise<Report> {
  const { bootReport } = await import('../bootGpu');
  return bootReport(lab, canary);
}
