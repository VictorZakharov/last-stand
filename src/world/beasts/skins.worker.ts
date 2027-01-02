// Sculpts the village's animals off the main thread as the lobby loads (beasts/skinsAhead.ts), each kind and coat sent
// as it's done.
import { SCULPTED } from '../../data/villageAnimals';
import { packed, type PackedPiece } from '../../entities/models/form/packed';
import { beastSkins } from '../animals';
import { distant } from './bodies';

/** A skin as it crosses: its bodies from the finest to the coarsest, one the same as another by its place. */
export interface PackedSkin { key: string; bodies: (PackedPiece | number)[] }

const steps = beastSkins(SCULPTED);
let step = steps.next();
while (!step.done) step = steps.next();
for (const [key, skin] of step.value) {
  const buffers = new Set<ArrayBuffer>();
  const all = [skin.near, skin.far, ...distant(skin)];
  const bodies = all.map((body, k) => (all.indexOf(body) < k ? all.indexOf(body) : packed(body, buffers)));
  self.postMessage({ key, bodies } satisfies PackedSkin, { transfer: [...buffers] });
}
self.postMessage(null);
