import type { Lab } from '../lab';

export async function chessReactions(lab: Lab, options: { film: boolean; canary: boolean }) {
  const { reactionsAtBoard } = await import('../chessReactions');
  return reactionsAtBoard(lab, options);
}
