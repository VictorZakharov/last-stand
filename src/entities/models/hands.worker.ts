// Sculpts a side's hand of a build off the main thread while the game loads (models/hands.ts `preloadHands`): the
// side and build are the worker's name.
import { keepAll, kept, useStore } from '../../core/kept';
import { COARSE_NAMED, sculptSide, sideNamed } from './hands';
import { packHand, setHandsCoarse, type PackedHand } from './handShape';

useStore('hands');

async function makeHand(): Promise<void> {
  // The worker's name includes side, build, open/shut and detail. The store
  // also checks the compiled worker's hash, as it does for the head.
  const key = `hand:${self.name}`;
  const saved = await kept<PackedHand>(key).catch(() => undefined);
  if (saved) {
    self.postMessage(saved);
    self.close();
    return;
  }
  // If the simplifier is unavailable, still send the fallback for this
  // visit, but let the next one try for the proper coarse shape again.
  let cacheable = true;
  try { await setHandsCoarse(self.name.endsWith(COARSE_NAMED)); }
  catch { cacheable = false; }
  const { s, build, closed } = sideNamed(self.name);
  const { packed, buffers } = packHand(sculptSide(s, build, closed));
  const writing = cacheable && keepAll([[key, packed]]);
  self.postMessage(packed, { transfer: buffers });
  await writing;
  self.close();
}

// Release the wait even if the sculpt failed. The page builds a missing side.
void makeHand().catch(() => { self.postMessage(null); self.close(); });
