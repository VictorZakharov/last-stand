// Exclude the native lab's other entry points from the Patch build.
export { roomTables } from './tables.ts';
import type { Model } from '../../src/types';
import { openPeer as nativePeer, type PeerWire } from '../../src/headless/fight.ts';
import { startSteps } from '../../src/headless/fightPeer.ts';
import { aiParty } from './aiParty.ts';
import { bossesLoading, waitForBosses } from '../../src/headless/bossLoads.ts';
import { enemyIndex } from '../../src/entities/enemyAI.ts';
import { buildModel } from '../../src/entities/models/index.ts';
import { G } from '../../src/state.ts';
import { fieldSeeds, forgetFields, growFields, swarmField } from '../../src/world/navigation.ts';
import { markFoeGridDirty } from '../../src/world/foeGrid.ts';
import { freeze, nameArena, nameOf, thaw, thingOf, watched } from './freeze.ts';
import { pack, unpack, unpackSteps } from './pack.ts';

/** Capture between steps. The frozen rows hold only values and numbered references. Finish encoding
 * before the next capture reuses that storage. Gameplay can advance in between. */
function capture() {
  // (first: a prop broken this step is only taken out of the ways as they're next read)
  const ways = fieldSeeds(), { save: { shapes, rows, changed, lets, weak }, problems } = freeze();
  return { encode: () => pack([shapes, rows, changed, lets, weak, ways]), problems };
}

/** The direct peer and the replay checks can ask for the two phases together. */
function save() {
  const { encode, problems } = capture();
  return { save: encode(), problems };
}

/** Build the obstacle grid before the first chase, in a loading tick of its own. A resumed
 * fight builds it after applying the checkpoint, once its breakable obstacles are in place. */
function* prepareArena(slice?: number, restoring = false) {
  yield* nameArena(slice);
  if (restoring) return;
  yield* growFields([]);
  // The first solve also initializes the Wasm pathfinder. Do it while the arena loads, then
  // discard this route. Live targets, refresh times and the rebuild budget must start untouched.
  const hero = G.players[0];
  if (hero) {
    swarmField(hero.radius, hero, hero.pos.x, hero.pos.z);
    forgetFields();
  }
}

/** The fight of a save on an arena just built and named, a piece at a time. */
function* restore(saved: string): Generator<void> {
  const [shapes, rows, changed, lets, weak, ways] = (yield* unpackSteps(saved)) as any[];
  yield;
  yield* thaw({ shapes, rows, changed, lets, weak }, buildModel as (kind: string) => Model);
  enemyIndex.rebuild(G.enemies);
  yield* growFields(ways);
  markFoeGridDirty();
}

// (called by the code closures.ts writes at the bundle's end)
export { bindFight } from './freeze.ts';

export function openPeer(wire: PeerWire) {
  return {
    ...nativePeer(wire, aiParty), startSteps, bossesLoading, waitForBosses,
    nameArena: prepareArena, nameOf, thingOf, watched, capture, save, restore, unpack,
  };
}
