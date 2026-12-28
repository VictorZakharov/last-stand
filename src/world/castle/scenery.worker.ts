import { kept, keepAll } from '../../core/kept';
import { GATE_AT, groundAt, RING } from '../../data/castlePlan';
import { DoubleSide, FrontSide, LitMaterial, Mesh, Node } from '../../engine/api/index.ts';
import { bakeStaticShadowsSteps } from '../shadowBake';
import { drawnInShadowsOnly } from '../culling';
import { mergeStill } from '../stillMerge';
import { carvedBasin, carvedTiers } from '../fountainStone';
import { flatten, type Batch } from './sceneryData';
import { stretch } from './curtain';
import { buildClimbs } from './climbs';
import { watchFire, well } from './courtFixtures';
import { gardenGround } from './gardenGround';
import { terrace } from './gardenTerrace';
import { ground } from './groundwork';
import { keepOutside } from './keepOutside';
import { CELL, onlyLargeCast, type Yard } from './kit';
import type { CastleMats } from './mats';
import type { Raising } from './raising';
import type { Part, Pieces } from './scenery';
import { bowyer, dyer, orders, provisions, supplies, wagon } from './stalls';
import { cornerTower } from './towers';
import type { GreenMats } from './greenery';
import { kitchenStores } from './kitchenStores';
import { mews } from './mews';
import { training } from './sand';
import { smithy } from './smithy';
import { stable } from './stable';
import { farWoods } from './pass/farWoods';
import { nearTrees } from './pass/planted';
import { outcrops } from './pass/rocks';
import { keepIvy, wallIvy } from './ward';
import { wardStone } from './wardStone';

// Only geometry crosses. Use a stable token for each material, including lazy getters.
// Only the face direction matters to the shadow bake. The page checks this against
// the live material before accepting a batch and attaches the painted textures.
const twoSided = new Set<keyof CastleMats | keyof GreenMats>([
  'banner', 'blue', 'cabbage', 'canvas', 'hanging', 'leaf', 'mail', 'pleated', 'plume', 'thatch', 'tuft', 'woollen',
]);

function settle(pieces: Pieces): void {
  const { group, cuts, stretches } = pieces;
  group.name = 'castle';
  group.userData.mergeCell = CELL.size;
  group.userData.mergeCellLeast = CELL.least;
  for (const { node } of cuts) node.userData.mergeApart = true;
  for (const { upper } of pieces.stairs ?? []) upper.userData.mergeApart = true;
  onlyLargeCast(group);
  for (const _ of bakeStaticShadowsSteps(group, true, true)) { /* finish off the page */ }
  group.traverse(node => {
    if (!(node instanceof Mesh)) return;
    node.matrixAutoUpdate = false;
    if (drawnInShadowsOnly(node)) node.userData.bakedCaster = true;
  });
  mergeStill(group);

  // Keep the attachment points for ivy and cutaway dependencies, including empty ones.
  const keep = new Set(stretches.map(s => s.node));
  for (const { upper } of pieces.stairs ?? []) keep.add(upper);
  for (const { node, on } of cuts) {
    keep.add(node);
    if (on) keep.add(on);
  }
  function prune(node: Node): void {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const child = node.children[i];
      if (child instanceof Mesh) continue;
      prune(child);
      if (!child.children.length && !keep.has(child)) node.remove(child);
    }
  }
  if (!import.meta.env.DEV) prune(group);
}

function finish<T>(steps: Generator<void, T>): T {
  let step = steps.next();
  while (!step.done) step = steps.next();
  return step.value;
}

function build(part: Part): Pieces {
  const group = new Node();
  const mats = new Proxy({} as CastleMats, {
    get(target, name: keyof CastleMats) {
      if (!(name in target)) Object.assign(target, { [name]: new LitMaterial({
        userData: { slot: name }, side: twoSided.has(name) ? DoubleSide : FrontSide,
      }) });
      return target[name];
    },
  });
  const raising: Raising = { group, mats, cuts: [], solids: [], perches: [] };
  // (the garden is lifted onto the court whole: told the ward's heights too, its pavilion and statues stood in the air)
  const yard: Yard = { group, mats, obstacles: [], updaters: [], floorAt: part === 'garden' ? undefined : groundAt };
  const stretches: Pieces['stretches'] = [];
  // Ivy only asks for the tuft material. Give it the same token and face
  // direction as the page. restore() binds the actual leaf texture.
  const green = { tuft: new LitMaterial({ userData: { slot: 'tuft' }, side: DoubleSide }) } as GreenMats;
  let keep: Node | undefined;
  let stairs: Pieces['stairs'];
  if (part === 'walls') {
    for (let i = 0; i < RING.length; i++) {
      stretches.push(finish(stretch(raising, i)));
    }
    for (const _ of wallIvy(stretches, green)) { /* same parents as the local build */ }
  } else if (part === 'towers') {
    for (let i = 0; i < RING.length; i++) if (i !== GATE_AT) cornerTower(raising, i);
  } else if (part === 'terrain') {
    for (const _ of ground(group, mats)) { /* cached with the scenery */ }
  } else if (part === 'gates' || part === 'quarters') {
    for (const _ of wardStone(part, raising)) { /* preserve recipe order */ }
    if (part === 'quarters') {
      keep = finish(keepOutside(raising, mats.leaded, yard.obstacles));
      for (const _ of keepIvy(keep, green)) { /* the same seed on every visit */ }
    } else {
      stairs = finish(buildClimbs(raising, yard.obstacles)).map(({ upper, shell }) => ({ upper, shell }));
    }
  } else if (part === 'court') {
    for (const make of [watchFire, well, smithy, stable, training]) make(yard);
  } else if (part === 'mews') {
    for (const _ of kitchenStores(yard)) { /* static stores and oven */ }
    mews(yard);
  } else if (part === 'woods') {
    for (const _ of farWoods(yard.group, mats as CastleMats)) { /* cards alone, painted on the page */ }
  } else if (part === 'market') {
    for (const make of [wagon, provisions, orders, dyer, bowyer]) make(yard);
    for (const _ of supplies(yard)) { /* keep collision order */ }
  } else {
    for (const _ of gardenGround(yard)) { /* finish in this worker */ }
    for (const _ of terrace(yard, raising)) { /* chairs still register on the page */ }
  }
  if (yard.updaters.length) throw new Error('Static scenery acquired an updater');
  const { cuts, solids, perches } = raising;
  const fountain = part === 'garden' ? { basin: carvedBasin(), tiers: carvedTiers(true) } : undefined;
  const land = part === 'woods' ? { rocks: finish(outcrops()), trees: finish(nearTrees()) } : undefined;
  const pieces = { group, cuts, solids, perches, stretches, stairs, keep, obstacles: yard.obstacles, fountain, land };
  settle(pieces);
  return pieces;
}

self.onmessage = async ({ data: parts }: MessageEvent<Part[]>) => {
  // Start all reads before writing. Never wait for storage to commit before
  // building the next part, but keep the worker alive until both writes settle.
  const writes: Promise<void>[] = [];
  const jobs = parts.map((part) => {
    const version = part === 'woods' ? ':land' : part === 'walls' || part === 'quarters' ? ':ivy' : '';
    const key = 'highwarden:' + part + version;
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
