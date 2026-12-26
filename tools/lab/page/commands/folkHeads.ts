// `folkheads`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import type { FolkHeadsOptions } from '../folkHeads';

/** Bertram and Odo in the heads grown for them. */
export async function folkHeads(lab: Lab, command: FolkHeadsOptions): Promise<Report> {
  if (command.cost) {
    const { folkCost } = await import('../folkCost');
    return folkCost(lab, command);
  }
  if (command.bodies) {
    const { folkBodies } = await import('../folkBodies');
    return folkBodies(lab, command);
  }
  if (command.work) {
    const { folkAtWork } = await import('../folkAtWork');
    return folkAtWork(lab, command);
  }
  if (command.chess) {
    const { folkAtChess } = await import('../folkAtChess');
    return folkAtChess(lab, command);
  }
  if (command.slow) {
    const { folkWaits } = await import('../folkWaits');
    return folkWaits(lab, command);
  }
  const { folkHeads: measure } = await import('../folkHeads');
  return measure(lab, command);
}
