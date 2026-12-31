// `lab gearbetween`: the inventory between a run's waves (src/game/gearBetweenWaves.ts; from the owner: "lets make it
// possible to view inventory between waves, change gear if player wants... not including pending gear ofc... only
// what players owned at the start of run", "opening inventory and throwing stuff on the floor should be possible in
// single player too", "we should have a test for this... that thrown gear disappears after next wave starts.... and
// when throw/bank, it does not appear anywhere either, not on ground in village and no in inventory").
// A solo run whose waves clear with no fight; at each choice after a wave I opens the inventory, and:
// - wave 1: none of the run's bag among the panels, an item equipped by a click (his health's share kept), another
//   thrown by a Shift-click: out of his inventory and on the battleground's floor; then C, and as the next wave's
//   countdown begins the panels are put away and the thrown item is nowhere (floor, inventory, stash, worn);
// - wave 2: another thrown, then B and the summary closed back to the village: the thrown item is nowhere there
//   either (the village's floor, the stores, the save loaded back), and the bag's finds all banked.
// `--canary` puts the item thrown before the bank back in his inventory once in the village, which must be caught.
import { G } from '../../../src/state';
import { CLASSES } from '../../../src/data/classes/index';
import { RARITIES } from '../../../src/data/items';
import { gainLoot, startRun } from '../../../src/game/run';
import { groundDrops } from '../../../src/game/groundItems';
import { gearOpenBetweenWaves } from '../../../src/game/gearBetweenWaves';
import { makeItem } from '../../../src/loot/items';
import { loadProfile, saveProfile } from '../../../src/loot/profile';
import type { Fixture, Lab, Report } from './lab';
import type { Item } from '../../../src/types';

/** Inventory setup for changing equipment between waves. */
export interface GearBetweenOptions {
  fixture: Fixture;
  /** put the item thrown before the bank back in his inventory, which must be caught */
  canary: boolean;
}

/** what he carries into the run */
const CARRIED = 6;
/** the finds the run's bag holds at each choice */
const FINDS = 3;
/** his health's share as the inventory opens: a swap must keep it */
const LIFE_SHARE = 0.5;
/** frames the lab waits on a step of the game's (a run's start, the summary) */
const WAIT = 900;
/** frames for the panels to open or close, and a click's change to land */
const SETTLE = 4;

/** `count` items of the hero's class, every rarity in turn. */
function itemsOf(count: number): Item[] {
  const cls = CLASSES[G.profile.classId];
  return Array.from({ length: count }, (_, i) => makeItem({ cls, rarity: RARITIES[i % RARITIES.length].id, ilvl: 3 }));
}

/** The lines and problems a check adds to. */
interface Found { lines: string[]; problems: string[] }

/** The wave under way cleared with no fight (its foes never sent), so the choice after it shows. */
async function clearWave(lab: Lab): Promise<void> {
  const run = G.run!;
  run.timer = 0;
  await lab.until(() => run.phase === 'fighting', 60, 'gearbetween: the countdown never ended');
  run.queue = [];
  run.boss = null;
  await lab.until(() => run.phase === 'cleared', 60, 'gearbetween: the wave never cleared');
}

/** The inventory opened by I at the choice after a wave. */
async function openByKey(lab: Lab, found: Found): Promise<boolean> {
  await lab.press('KeyI');
  await lab.step(SETTLE);
  const open = gearOpenBetweenWaves();
  found.lines.push(`  I at the choice: the inventory ${open ? 'open' : 'not open'}`);
  if (!open) found.problems.push('I at the choice after a wave opened no inventory');
  return open;
}

/** The inventory's cell of `item`, where it's shown. */
const cellOf = (item: Item): HTMLElement | null => document.querySelector<HTMLElement>(`[data-item="${item.id}"]`);
/** Whether `item` shows among the panels. */
const shown = (item: Item): boolean => !!cellOf(item)?.checkVisibility();

/** None of the run's bag shown among the panels. */
function bagHidden(found: Found): void {
  const seen = (G.run?.bag ?? []).filter(shown);
  found.lines.push(`  the run's bag: ${G.run?.bag.length ?? 0} finds, ${seen.length} shown`);
  if (seen.length) found.problems.push(`${seen.length} of the run's finds shown before they're banked`);
}

/** An item of his inventory equipped by a click on it: worn, his health's share kept. */
async function equipKeepsLife(lab: Lab, found: Found): Promise<void> {
  const item = G.profile.inventory.find(shown);
  if (!item) {
    found.problems.push('no item of his inventory shown to equip');
    return;
  }
  // (the lab holds his health at its share every frame: held at half, and read as the click's change lands, before a
  // frame puts it back)
  lab.lifeShare = LIFE_SHARE;
  await lab.step(1);
  const before = G.player.life / G.player.stats.maxLife;
  cellOf(item)!.click();
  const after = G.player.life / G.player.stats.maxLife;
  lab.lifeShare = 1;
  await lab.step(SETTLE);
  const worn = Object.values(G.profile.equipped).some(it => it?.id === item.id);
  found.lines.push(
    `  ${item.slot} equipped by a click: ${worn ? 'worn' : 'not worn'}, health ${pct(before)} to ${pct(after)}`
  );
  if (!worn) found.problems.push(`a click on a ${item.slot} between waves equipped nothing`);
  if (Math.abs(after - before) > 0.01)
    found.problems.push(`equipping between waves healed him (${pct(before)} to ${pct(after)})`);
}

/** An item of his inventory thrown by a Shift-click: out of his inventory and on the battleground's floor. */
async function throwOne(lab: Lab, found: Found): Promise<Item | null> {
  const item = G.profile.inventory.find(shown);
  if (!item) {
    found.problems.push('no item of his inventory shown to throw');
    return null;
  }
  cellOf(item)!.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
  await lab.step(SETTLE);
  const out = !G.profile.inventory.some((it) => it.id === item.id);
  const lies = groundDrops().some((d) => d.item.id === item.id);
  found.lines.push(`  ${item.slot} thrown by a Shift-click: ${out ? 'out of his inventory' : 'still carried'}, `
    + `${lies ? 'on the floor' : 'not on the floor'}`);
  if (!out) found.problems.push('a Shift-click between waves threw nothing');
  if (!lies) found.problems.push('an item thrown between waves lies on no floor');
  return item;
}

/** Where `item` is now: the floor, a store, what he wears, the save as stored. */
function whereIs(item: Item): string[] {
  const at = (items: Item[]): boolean => items.some((it) => it.id === item.id);
  const saved = loadProfile(G.profile.classId);
  const places: [string, boolean][] = [
    ['the floor', groundDrops().some((d) => d.item.id === item.id)],
    ['his inventory', at(G.profile.inventory)],
    ['the stash', at(G.profile.stash)],
    ['his gear', at(Object.values(G.profile.equipped).filter((it): it is Item => !!it))],
    ['the save', at([...saved.inventory, ...saved.stash])],
  ];
  return places.filter(([, here]) => here).map(([name]) => name);
}

/** The thrown `item` gone from everywhere, `when`. */
function goneEverywhere(item: Item | null, when: string, found: Found): void {
  if (!item) return;
  const places = whereIs(item);
  found.lines.push(`  ${when}: the thrown ${item.slot} ${places.length ? `in ${places.join(', ')}` : 'nowhere'}`);
  if (places.length) found.problems.push(`${when}, an item thrown between waves is in ${places.join(', ')}`);
}

/** The run's bag given `FINDS` finds, their ids. */
function findSome(): string[] {
  for (const item of itemsOf(FINDS)) gainLoot(item);
  return G.run!.bag.map((it) => it.id);
}

/** The first wave's choice: the panels, a swap and a throw, then C into the next wave. */
async function firstWave(lab: Lab, found: Found): Promise<void> {
  found.lines.push('wave 1, then Continue:');
  findSome();
  await clearWave(lab);
  if (!await openByKey(lab, found)) return;
  bagHidden(found);
  await equipKeepsLife(lab, found);
  const thrown = await throwOne(lab, found);
  await lab.press('KeyC');
  await lab.until(() => G.run?.phase === 'countdown', WAIT, 'gearbetween: Continue began no countdown');
  await lab.step(SETTLE);
  const open = gearOpenBetweenWaves();
  found.lines.push(`  the next wave's countdown: the inventory ${open ? 'still open' : 'put away'}`);
  if (open) found.problems.push('the inventory stayed open into the next wave\'s countdown');
  goneEverywhere(thrown, 'the next wave\'s countdown', found);
}

/** The second wave's choice: a throw, then B and back to the village. */
async function secondWave(lab: Lab, options: GearBetweenOptions, found: Found): Promise<void> {
  found.lines.push('wave 2, then Bank:');
  const bag = findSome();
  await clearWave(lab);
  if (!await openByKey(lab, found)) return;
  const thrown = await throwOne(lab, found);
  await lab.press('KeyB');
  await lab.until(() => !!document.querySelector<HTMLElement>('#btn-summary')?.checkVisibility(), WAIT,
    'gearbetween: Bank showed no summary');
  await lab.clickOn(document.querySelector<HTMLElement>('#btn-summary')!);
  await lab.until(() => G.mode === 'menu' && !G.run, WAIT, 'gearbetween: the summary never went back to the village');
  await lab.step(30);
  if (options.canary && thrown) {
    G.profile.inventory.push(thrown);
    saveProfile(G.profile);
  }
  goneEverywhere(thrown, 'back in the village', found);
  const held = new Set([...G.profile.inventory, ...G.profile.stash].map((it) => it.id));
  const banked = bag.filter((id) => held.has(id)).length;
  found.lines.push(`  the bag: ${banked} of ${bag.length} finds banked`);
  if (banked !== bag.length) found.problems.push(`${bag.length - banked} of the bag's finds not banked`);
}

/** The inventory between waves (the module's header says how). */
export async function gearBetween(lab: Lab, options: GearBetweenOptions): Promise<Report> {
  await lab.setup(options.fixture);
  const found: Found = { lines: [], problems: [] };
  G.profile.inventory = itemsOf(CARRIED);
  G.profile.stash = [];
  saveProfile(G.profile);
  if (!G.run) startRun(1);
  lab.letWavesCome();
  await lab.until(() => G.mode === 'run' && G.run?.phase === 'countdown', WAIT, 'gearbetween: the run never started');
  await firstWave(lab, found);
  await secondWave(lab, options, found);
  if (!options.canary) return { text: found.lines.join('\n'), problems: found.problems };
  const caught = found.problems.some((problem) => problem.includes('back in the village'));
  found.lines.push(`canary: the thrown item put back in his inventory ${caught ? 'caught' : 'missed'}`);
  return { text: found.lines.join('\n'), problems: caught ? [] : ['the canary\'s item kept went unseen'] };
}

/** A share as a percentage. */
const pct = (share: number): string => `${(share * 100).toFixed(0)}%`;
