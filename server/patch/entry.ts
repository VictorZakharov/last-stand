// Exclude the native lab's other entry points from the Patch build.
import { openPeer as nativePeer, type PeerWire } from '../../src/headless/fight.ts';
import { duelCheckpoint, restoreDuel, startSteps } from '../../src/headless/fightPeer.ts';
import { bossesLoading, waitForBosses } from '../../src/headless/bossLoads.ts';

export function openPeer(wire: PeerWire) {
  return { ...nativePeer(wire), startSteps, duelCheckpoint, restoreDuel, bossesLoading, waitForBosses };
}
