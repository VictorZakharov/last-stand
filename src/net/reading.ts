// A hero reading in the library, told to his partners (#964; game/study.ts): his state's `rd` (net/session.ts StateMsg)
// says the table he reads at and his beat there (taking the book up, reading, laying it down), so each partner's game
// poses its copy of him holding his book and reading (`heardReading`). Nothing of his study's gameplay goes with it:
// each player's Insights are his own, kept in his profile, and his books are his slot's tables (`spotsFor`).
import type { Player } from '../entities/player';
import { heardReading, readingToSay } from '../game/study';

/** What this game's hero is doing at the library's tables, for his state (none while he isn't reading). */
export const readingSaid = (): { rd?: number } => {
  const rd = readingToSay();
  return rd ? { rd } : {};
};

/** A partner's state heard: his reading as it says it (none: he isn't). */
export function readingHeard(p: Player, rd: number | undefined): void {
  heardReading(p, rd ?? 0);
}
