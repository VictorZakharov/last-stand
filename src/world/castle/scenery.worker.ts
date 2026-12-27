import { kept, keepAll } from '../../core/kept';
import { GATE_AT, groundAt, RING } from '../../data/castlePlan';
import { LitMaterial, Node } from '../../engine/api/index.ts';
import { carvedBasin, carvedTiers } from '../fountainStone';
import { flatten, type Batch } from './sceneryData';
import { stretch } from './curtain';
import { gardenGround } from './gardenGround';
import { terrace } from './gardenTerrace';
import { ground } from './groundwork';
import type { Yard } from './kit';
import type { CastleMats } from './mats';
import type { Raising } from './raising';
import type { Part, Pieces } from './scenery';
import { bowyer, dyer, orders, provisions, wagon } from './stalls';
import { cornerTower } from './towers';
import { wardStone } from './wardStone';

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
  } else if (part === 'terrain') {
    for (const _ of ground(group, mats)) { /* cached with the scenery */ }
  } else if (part === 'gates' || part === 'quarters') {
    for (const _ of wardStone(part, raising)) { /* restore on either side of the climbs */ }
  } else if (part === 'market') {
    for (const make of [wagon, provisions, orders, dyer, bowyer]) make(yard);
  } else {
    for (const _ of gardenGround(yard)) { /* finish in this worker */ }
    for (const _ of terrace(yard, raising)) { /* chairs still register on the page */ }
  }
  if (yard.updaters.length) throw new Error('Static scenery acquired an updater');
  const { cuts, solids, perches } = raising;
  const fountain = part === 'garden' ? { basin: carvedBasin(), tiers: carvedTiers(true) } : undefined;
  return { group, cuts, solids, perches, stretches, obstacles: yard.obstacles, fountain };
}

self.onmessage = async ({ data: parts }: MessageEvent<Part[]>) => {
  // Start all reads before writing. Never wait for storage to commit before
  // building the next part, but keep the worker alive until both writes settle.
  const writes: Promise<void>[] = [];
  const jobs = parts.map((part) => {
    const key = 'highwarden:' + part;
    return { part, key, read: kept<Batch>(key).catch(() => undefined) };
  });
  for (const { part, key, read } of jobs) {
    try {
      const hit = await read;
      const value = hit ?? flatten(build(part)).value;
      if (!hit) writes.push(keepAll([[key, value]]));
      self.postMessage({ part, value, cached: !!hit }, { transfer: [value.buffer] });
    } catch (error) {
      self.postMessage({ part, error: String(error) });
    }
  }
  await Promise.all(writes);
  self.close();
};
