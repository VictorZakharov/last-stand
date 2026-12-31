// `lab bankfull`: clear a wave and bank a mixed bag into full stores. The weakest of everything is let go, no better
// item than one kept, and nothing else moves: an item that stays in a store keeps its order there (its cell:
// `lab storecells`). Nothing is dropped in the arena or the Sanctuary.
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes/index';
import { RARITIES } from '../../../src/data/items';
import { RUN } from '../../../src/data/balance';
import { gainLoot, startRun } from '../../../src/game/run';
import { groundDrops, throwItem } from '../../../src/game/groundItems';
import { byValue, itemPower, makeItem } from '../../../src/loot/items';
import { checkSum } from '../../../src/loot/legal';
import { loadProfile, peekProfile, profileKey, saveProfile } from '../../../src/loot/profile';
import type { Fixture, Lab, Report } from './lab';
import type { Item, Profile, RarityId } from '../../../src/types';
import { saveSlot } from '../../../src/loot/saveSlots';

/** Store and loot setup for banking with full storage. */
export interface BankFullOptions {
  fixture: Fixture;
  /** Reintroduce a drop on return, which the regression check must catch. */
  canary: boolean;
}

/** the bag banked: the report's some 100 */
const BAG = 100;
/** frames the lab waits on a step of the game's (a run's start, the summary) */
export const WAIT = 900;

/** `count` items of the hero's class, every rarity in turn. */
export function itemsOf(count: number, ilvl: number, rarity?: RarityId): Item[] {
  const cls = CLASSES[G.profile.classId];
  return Array.from({ length: count }, (_, i) =>
    makeItem({ cls, rarity: rarity ?? RARITIES[i % RARITIES.length].id, ilvl })
  );
}

/** Click the page element selected by the bank scenario. */
export async function click(lab: Lab, selector: string): Promise<void> {
  await lab.until(() => !!document.querySelector<HTMLElement>(selector)?.checkVisibility(), WAIT,
    `bankfull: ${selector} never showed`);
  await lab.clickOn(document.querySelector<HTMLElement>(selector)!);
}

/** The wave cleared with no fight (its foes never sent), so the choice after it shows. */
export async function clearWave(lab: Lab): Promise<void> {
  const run = G.run!;
  run.timer = 0;
  await lab.until(() => run.phase === 'fighting', 30, 'bankfull: the countdown never ended');
  run.queue = [];
  run.boss = null;
  await lab.until(() => run.phase === 'cleared', 60, 'bankfull: the wave never cleared');
}

/** Compare actual membership, independent of UI ordering. */
const ids = (items: Item[]): string => items.map((it) => it.id).sort().join(',');

/** Whether the items of `before` still in `after` stand in the same order there. */
function orderKept(before: Item[], after: Item[]): boolean {
  const now = new Set(after.map((it) => it.id));
  const stayed = before.filter((it) => now.has(it.id)).map((it) => it.id);
  const was = new Set(stayed);
  return after.filter((it) => was.has(it.id)).map((it) => it.id).join(',') === stayed.join(',');
}

/** An older local save has stronger gear in the stash and the weakest gear in inventory: loaded, it stays so, but
 *  for the weakest let go past both stores' room and a stash over its size sending its best up. */
function checkLoad(p: Profile, stashCount: number, problems: string[]): string {
  const key = profileKey(p.classId);
  const capacity = RUN.stores.inventory + RUN.stores.stash;
  const cls = CLASSES[p.classId];
  const original = {
    ...p,
    inventory: Array.from({ length: RUN.stores.inventory }, () =>
      makeItem({ cls, slot: 'chest', rarity: 'common', ilvl: 100 })
    ),
    stash: itemsOf(stashCount, 1, 'rare'),
  };
  saveProfile(original);
  const before = localStorage.getItem(key)!;
  if (JSON.parse(before).stash.length !== stashCount) throw new Error('bankfull: the saved fixture was never planted');
  const preview = peekProfile(p.classId, saveSlot());
  if (!preview || preview.inventory.length > RUN.stores.inventory || preview.stash.length > RUN.stores.stash
    || localStorage.getItem(key) !== before) {
    problems.push('previewing the save did not read a capped view without writing it');
  }

  const floorBefore = groundDrops().length;
  const loaded = loadProfile(p.classId);
  const after = localStorage.getItem(key)!;
  const persisted: Profile = JSON.parse(after);
  const excludedByPower = [...original.inventory, ...original.stash]
    .sort((a, b) => itemPower(b) - itemPower(a)).slice(RUN.stores.inventory);
  if (!excludedByPower.some((item) => item.rarity === 'rare')) {
    throw new Error('bankfull: the load fixture did not make rarity compete with power');
  }
  // (the commons are the weakest: past both stores' room they go; the stash's best come up into the room left)
  const commonsKept = original.inventory.slice().sort(byValue).slice(0, capacity - stashCount);
  const raresUp = original.stash.slice().sort(byValue).slice(0, Math.max(0, stashCount - RUN.stores.stash));
  const raresLeft = original.stash.filter((item) => !raresUp.includes(item));
  if (ids(loaded.inventory) !== ids([...commonsKept, ...raresUp]) || ids(loaded.stash) !== ids(raresLeft)) {
    problems.push(`loading 40/${stashCount} moved more than the weakest let go and the stash's excess`);
  }
  if (!orderKept(original.inventory, loaded.inventory) || !orderKept(original.stash, loaded.stash)) {
    problems.push(`loading 40/${stashCount} put the items it kept in another order`);
  }
  if (ids(loaded.inventory) !== ids(persisted.inventory) || ids(loaded.stash) !== ids(persisted.stash)
    || (stashCount > RUN.stores.stash && after.length >= before.length) || checkSum(persisted) !== 'ok') {
    problems.push(`loading 40/${stashCount} did not persist its stores, signed`);
  }
  loadProfile(p.classId);
  if (localStorage.getItem(key) !== after) problems.push('loading the repaired save rewrote it again');
  if (groundDrops().length !== floorBefore) problems.push('loading an overfull save spawned gear on the floor');
  return `loaded 40/${stashCount}: ${loaded.inventory.length} in inventory (${raresUp.length} come up), `
    + `${loaded.stash.length} in stash, ${original.inventory.length - commonsKept.length} let go`;
}

/** Both stores reload exactly and banking never spawns a floor item. */
export async function bankFull(lab: Lab, options: BankFullOptions): Promise<Report> {
  await lab.setup(options.fixture);
  const p = G.profile;
  const problems: string[] = [];
  const loads = [RUN.stores.stash, RUN.stores.stash + 13].map((count) => checkLoad(p, count, problems));
  p.inventory = itemsOf(RUN.stores.inventory, 5);
  // Match the reported save left at 53/40 by the old bank.
  p.stash = itemsOf(RUN.stores.stash + 13, 5);
  saveProfile(p);
  const inventory = p.inventory.slice();
  const stash = p.stash.slice();

  if (!G.run) startRun(1);
  lab.letWavesCome();
  await lab.until(() => G.mode === 'run' && G.run?.phase === 'countdown', WAIT, 'bankfull: the run never started');
  for (const item of itemsOf(BAG, 1)) gainLoot(item);
  await clearWave(lab);
  const bag = G.run!.bag.slice();
  if (bag.length < BAG) throw new Error(`bankfull: the run held only ${bag.length} of the ${BAG} items gained`);
  const ranked = [...inventory, ...stash, ...bag].sort(byValue);
  const capacity = RUN.stores.inventory + RUN.stores.stash;
  const best = ranked.slice(0, capacity);
  const overflow = ranked.slice(capacity);
  if (!best.some((it) => bag.includes(it)) || !overflow.some((it) => inventory.includes(it))) {
    throw new Error('bankfull: the fixture did not make spoils and older gear compete for both stores');
  }

  await click(lab, '#decision .bank');
  await lab.until(() => !!document.querySelector<HTMLElement>('#btn-summary')?.checkVisibility(), WAIT,
    'bankfull: the summary never showed');
  const receipt = document.querySelector('#summary .sm-sub')?.textContent ?? '';
  if (groundDrops().length) throw new Error('bankfull: bank overflow appeared in the arena');
  await click(lab, '#btn-summary');
  await lab.until(() => G.mode === 'menu' && !G.run, WAIT, 'bankfull: the summary never returned to the village');
  await lab.step(30);
  if (options.canary) throwItem(overflow[0]);

  const expectedReceipt = `${p.inventory.filter((it) => bag.includes(it)).length} in inventory, `
    + `${p.stash.filter((it) => bag.includes(it)).length} in stash`;
  const floor = groundDrops();
  const reloaded = loadProfile(p.classId);
  if (!receipt.includes(expectedReceipt) || !receipt.includes(`Discarded ${overflow.length} lower-ranked`)) {
    problems.push(`bank summary misreported placement: ${receipt}`);
  }
  if (ids([...p.inventory, ...p.stash]) !== ids(best)) {
    problems.push('banking did not keep the best 80 of everything across the two stores');
  }
  if (p.inventory.length > RUN.stores.inventory || p.stash.length > RUN.stores.stash) {
    problems.push(`banking left the stores over their sizes (${p.inventory.length}/${p.stash.length})`);
  }
  if (!orderKept(inventory, p.inventory) || !orderKept(stash, p.stash)) {
    problems.push('banking put the items that stayed in a store in another order');
  }
  const floorProblem = 'banking spawned gear on the Sanctuary floor';
  if (floor.length) problems.push(floorProblem);
  if (ids(reloaded.inventory) !== ids(p.inventory) || ids(reloaded.stash) !== ids(p.stash)) {
    problems.push('the save did not reload both stores exactly');
  }

  const result = `${loads.join('\n')}\n${bag.length} spoils banked into 40/53 stored items: ${expectedReceipt}, ` +
    `${overflow.length} discarded, ${floor.length} items on the floor`;
  if (!options.canary) return { text: result, problems };
  return {
    text: `${result}\ncanary: ${problems.join(', ')}`,
    problems: problems.includes(floorProblem) ? problems.filter((problem) => problem !== floorProblem)
      : [...problems, 'the canary floor drop went unseen'],
  };
}
