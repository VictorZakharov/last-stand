import type { Lab } from '../lab';
import type { Venue } from '../../../../src/chess/villagers';

/** Run the reaction sequence at the chessboard. */
export async function chessReactions(lab: Lab, options: { film: boolean; canary: boolean; venue?: Venue }) {
  const { reactionsAtBoard } = await import('../chessReactions');
  return reactionsAtBoard(lab, options);
}
