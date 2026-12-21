// Exclude the native lab's other entry points from the Patch build.
import { openPeer as nativePeer, type PeerWire } from '../../src/headless/fight.ts';
import { startSteps } from '../../src/headless/fightPeer.ts';

export function openPeer(wire: PeerWire) {
  return { ...nativePeer(wire), startSteps };
}
