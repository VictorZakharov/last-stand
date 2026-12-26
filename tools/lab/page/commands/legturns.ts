// `legturns`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report, ViewName } from '../lab';
import type { LegTurnsOptions } from '../legTurns';

/** What `--film` asks for beside the measure's options: the moves filmed, and the views in each picture. */
interface Filmed {
  film: boolean;
  views: ViewName[];
}

/** `lab legturns`: each leg joint's turn from frame to frame through the hero's lunges, leaps and sits, a snap in any
 *  a problem; with `film`, the moves filmed instead and nothing read. */
export async function legturns(lab: Lab, command: LegTurnsOptions & Filmed): Promise<Report> {
  if (command.film) {
    const { filmLegTurns } = await import('../legTurnsFilm');
    return { text: '', problems: [], moments: await filmLegTurns(lab, command.fixture, command.moves, command.views) };
  }
  const { legTurns } = await import('../legTurns');
  return legTurns(lab, command);
}
