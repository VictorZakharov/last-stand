// `chessChairs`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { ChessChairsOptions } from '../chessChairs';

/** `lab chessdemo --chairs`'s work on the page. */
export async function chessChairs(lab: Lab, options: ChessChairsOptions): Promise<Report> {
  const { chessChairs: measure } = await import('../chessChairs');
  return measure(lab, options);
}
