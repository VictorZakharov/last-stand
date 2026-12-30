// Exclude the native lab's other entry points from the Patch build.
export { roomTables } from './tables.ts';
import type { Model } from '../../src/types';
import { openPeer as nativePeer, type PeerWire } from '../../src/headless/fight.ts';
import { startSteps } from '../../src/headless/fightPeer.ts';
import { aiParty } from './aiParty.ts';
import { bossesLoading, waitForBosses } from '../../src/headless/bossLoads.ts';
import { buildModel } from '../../src/entities/models/index.ts';
import { fieldSeeds, growFields } from '../../src/world/navigation.ts';
import { markFoeGridDirty } from '../../src/world/foeGrid.ts';
import { freeze, nameArena, nameOf, thaw, thingOf, watched } from './freeze.ts';
import { pack, unpack, unpackSteps } from './pack.ts';

/** The fight between two of its steps as one string, and what of it couldn't be written: none, or it's no save. */
function save(): { save: string; problems: string[] } {
  // (first: a prop broken this step is only taken out of the ways as they're next read)
  const ways = fieldSeeds(), { save: { shapes, rows, changed, lets, weak }, problems } = freeze();
  return { save: pack([shapes, rows, changed, lets, weak, ways]), problems };
}

/** The fight of a save on an arena just built and named, a piece at a time. */
function* restore(saved: string): Generator<void> {
  const [shapes, rows, changed, lets, weak, ways] = (yield* unpackSteps(saved)) as any[];
  yield;
  yield* thaw({ shapes, rows, changed, lets, weak }, buildModel as (kind: string) => Model);
  yield* growFields(ways);
  markFoeGridDirty();
}

// (called by the code closures.ts writes at the bundle's end)
export { bindFight } from './freeze.ts';

export function openPeer(wire: PeerWire) {
  return {
    ...nativePeer(wire, aiParty), startSteps, bossesLoading, waitForBosses,
    nameArena, nameOf, thingOf, watched, save, restore, unpack,
  };
}
