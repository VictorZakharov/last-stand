import type { Lab, Report } from '../lab';

export async function chessDemo(lab: Lab, options: { film: boolean; canary: boolean }): Promise<Report> {
  const { opening } = await import('../chessDemo');
  return opening(lab, options);
}
