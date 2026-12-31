// The grown heads the heroes are to wear (models/person/heroHead.ts), waited for: they're grown by a worker, in a time
// of its own, and would come on another frame of every run.
import type { Lab } from './lab';
import * as growing from '../../../src/entities/models/person/growing';

const { GROWING } = growing;
/** the bodies whose levels for the engine's pool are still to come (an A/B's older commit has none) */
const levelsComing = (): number => (growing as { LEVELS?: { coming: number } }).LEVELS?.coming ?? 0;

type HeroHeads = typeof import('../../../src/entities/models/person/heroHead');

/** the module that puts them on, where the tree has it (an A/B's older commit has none) */
const HEADS = Object.values(
  import.meta.glob<HeroHeads>('../../../src/entities/models/person/heroHead.ts', { eager: true }),
)[0];

/** Once every head asked for is on its hero, or has failed: whether any was waited for. */
export async function heroHeadsOn(): Promise<boolean> {
  const coming = HEADS ? [...HEADS.HEADS_COMING] : [];
  await Promise.all(coming);
  return coming.length > 0;
}

/** the rounds in a row with none on its way for all to have come, and the most waited for */
const QUIET = 3, ROUNDS = 400;

/** From here on every hero grown and shown in the detail a player's page draws him in where he stands (`perf --finest`:
 *  the lab's own pages draw the coarsest alone), once they all have it. What puts it back. */
export async function grownAsPlayed(lab: Lab): Promise<() => void> {
  const { finest } = GROWING;
  GROWING.finest = true;
  for (let quiet = 0, round = 0; quiet < QUIET && round < ROUNDS; round++) {
    await lab.step(2);
    const waited = await heroHeadsOn();
    if (levelsComing()) await new Promise((go) => { setTimeout(go, 50); });
    quiet = waited || levelsComing() ? 0 : quiet + 1;
  }
  return () => { GROWING.finest = finest; };
}

/** how near he's looked at for his finest (m) */
const CLOSE = 0.3;

/** The hero's grown head in the finest his level draws, as close to him in play, grown first if he hasn't it. */
export async function heroFinest(lab: Lab, model = lab.model): Promise<void> {
  const head = HEADS?.grownOn(model);
  if (!head) return;
  const { finest } = GROWING;
  GROWING.finest = true;
  try {
    head.seenFrom(CLOSE);
    await heroHeadsOn();
    head.seenFrom(CLOSE);
  } finally {
    GROWING.finest = finest;
  }
}
