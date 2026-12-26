import { kept, keepAll } from '../../core/kept';
import { GATE_AT, groundAt, RING } from '../../data/castlePlan';
import { LitMaterial, Node } from '../../engine/api/index.ts';
import { flatten, type Batch } from './sceneryData';
import { stretch } from './curtain';
import { gardenGround } from './gardenGround';
import type { Yard } from './kit';
import type { CastleMats } from './mats';
import type { Raising } from './raising';
import type { Part, Pieces } from './scenery';
import { bowyer, dyer, orders, provisions, wagon } from './stalls';
import { cornerTower } from './towers';

// Only geometry crosses. Use a stable token for each material, including lazy getters.
// The page binds its own painted materials before any shadow or merge pass.
function build(part: Part): Pieces {
  const group = new Node();
  const mats = new Proxy({} as CastleMats, {
    get(target, name: keyof CastleMats) {
      if (!(name in target)) Object.assign(target, { [name]: new LitMaterial({ userData: { slot: name } }) });
      return target[name];
    },
  });
  const raising: Raising = { group, mats, cuts: [], solids: [], perches: [] };
  const yard: Yard = { group, mats, obstacles: [], updaters: [], floorAt: groundAt };
  const stretches: Pieces['stretches'] = [];
  if (part === 'walls') {
    for (let i = 0; i < RING.length; i++) {
      const steps = stretch(raising, i);
      let step = steps.next();
      while (!step.done) step = steps.next();
      stretches.push(step.value);
    }
  } else if (part === 'towers') {
    for (let i = 0; i < RING.length; i++) if (i !== GATE_AT) cornerTower(raising, i);
  } else if (part === 'market') {
    for (const make of [wagon, provisions, orders, dyer, bowyer]) make(yard);
  } else {
    for (const _ of gardenGround(yard)) { /* finish in this worker */ }
  }
  if (yard.updaters.length) throw new Error('Static scenery acquired an updater');
  const { cuts, solids, perches } = raising;
  return { group, cuts, solids, perches, stretches, obstacles: yard.obstacles };
}

self.onmessage = async ({ data: part }: MessageEvent<Part>) => {
  try {
    const key = 'highwarden:' + part;
    const hit = await kept<Batch>(key);
    if (hit) {
      self.postMessage({ value: hit, cached: true }, { transfer: [hit.buffer] });
    } else {
      const { value, transfer } = flatten(build(part));
      const writing = keepAll([[key, value]]);
      self.postMessage({ value, cached: false }, { transfer });
      await writing;
    }
  } catch (error) {
    self.postMessage({ error: String(error) });
  } finally {
    self.close();
  }
};
