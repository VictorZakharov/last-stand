// The hero selection screen stood on for a measure of its frame (`lab rust --heroes`): the hall of heroes opened from
// the village as its dais opens it, and the frame let come to rest. The 4K Mac's report (trace 1TME-VCJ0) was taken
// there, standing still, and no measure of the frame's parts could reach it.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { hallFocus, hallHeroes, hallReady } from '../../../src/game/hall';
import { openHall } from './hallMoves';

/** the frames the hero in focus is given to show his skill off and stand again */
const REST_FRAMES = 300;

/** The hero selection screen opened over the village's hall, and its hero in focus let come to rest. */
export async function onHeroSelection(lab: Lab): Promise<void> {
  if (!(await openHall(lab))) throw new Error('lab: the hero selection screen was never asked for');
  await lab.step(REST_FRAMES);
  if (!hallReady()) throw new Error('lab: the hall of heroes closed before it was measured');
}

/** What stands on the hero selection screen, as a line. */
export function heroSelectionSaid(): string {
  const heroes = hallHeroes().filter(Boolean).length;
  return `the hero selection screen, the ${G.player.cls.id}'s (${heroes} heroes stood, the one in focus `
    + `${hallFocus()})`;
}
