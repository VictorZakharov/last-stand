// A studio play owns its page until it finishes. Compile its keys once, without changing a
// shared curve or the default pose of another weapon.
import { prepareStrike, type StrikeBody as Tracks } from '../../src/entities/models/greatStep';
import { read } from '../../src/entities/models/swordChain';
import type { Node } from '../../src/engine/api/index.ts';
import { tunable } from '../../src/core/tuning';

const mix = tunable('strikeBody', { share: 1 });
/** The game's tracks with optional extra time for the studio's return to guard. */
export type StrikeBody = Tracks & { recover?: number };
/** Only the current studio take can replace the game's swing. */
export let active: { take?: ReturnType<typeof prepareStrike>; time: number } | undefined;

/** Extra seconds to let the Warrior recover on the studio clock. */
export const recoveryOf = (keys?: StrikeBody): number => (keys?.recover ?? 0) * mix.share;

/** Move only the studio floor's root. Solve the legs during the pose, before draping the mail. */
export function stepInto(root: Node, time: number): void {
  if (!active) return;
  active.time = time;
  const travel = active.take?.keys.travel;
  if (!travel) return;
  const [x, z] = read(travel, time);
  root.position.set(x, 0, z);
}

/** Install the rough keys for one play and release them even if the recording fails. */
export async function withStrikeBody<T>(keys: StrikeBody, play: () => Promise<T>): Promise<T> {
  try {
    active = { take: mix.share ? prepareStrike(keys, mix.share) : undefined, time: 0 };
    return await play();
  } finally {
    active = undefined;
  }
}
