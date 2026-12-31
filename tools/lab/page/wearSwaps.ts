// `lab wearswaps`: gear put on and taken off by drag with no free cell, as the wearing rules allow (src/loot/wear.ts;
// from the owner: "we need swap without free slot, users complained", "it should also be possible to equip two handed
// instead of one handed and shield... as long as there is space to take off 2 items (1 available slot, 1 replacing
// current)", "and vice versa", "should only move to stash if stash is open"; of a worn piece clicked with the
// inventory full: "need a message"). A warrior with his inventory full (or one cell free), at the chest or with the
// inventory alone, drags and clicks as a player does (the steps: wearSwapSteps.ts). After each it reads what he wears,
// the inventory's grid as drawn and the stash: each piece where the rules put it, every other item in its cell, what
// took a drop lit while it was held (a refused drop dark), and a refused click said over him. `--canary swaps`: worn
// gear never swaps (`WORN_SWAPS`); `--canary silent`: nothing said (`SAY_FULL`); each caught by its first step.
import { G } from '../../../src/state';
import { RUN } from '../../../src/data/balance';
import { makeItem } from '../../../src/loot/items';
import { saveProfile } from '../../../src/loot/profile';
import * as menus from '../../../src/ui/menus';
import { toLobby } from './hallMoves';
import { middleOf, seenOf, type Fixture, type Lab, type Pictured, type Report } from './lab';
import { cellShown, closeChest, dragTo, FOLLOW_FRAMES, gridsNow, openChest, panelsClip, type Grid } from './storeDrag';
import { showPanels } from './lobbyPanels';
import * as floaters from '../../../src/ui/floaters';
import { FREE_CELL, PIECES, STEPS, TARGET_CELL, type End, type Piece, type Step } from './wearSwapSteps';
import type { Item, Slot } from '../../../src/types';

/** What a canary plants: worn gear never swaps (`WORN_SWAPS` off), or nothing said where a click is refused for want
 *  of a cell (`SAY_FULL` off). */
export type WearCanary = 'swaps' | 'silent';

/** Inventory setup for exchanging worn items. */
export interface WearSwapsOptions {
  fixture: Fixture;
  /** A fault planted, which its step must catch. */
  canary?: WearCanary;
}

/** The piece `name` of this step, made afresh (its id names it). */
function pieceOf(name: Piece): Item {
  const [slot, base] = PIECES[name];
  return { ...makeItem({ slot, base, rarity: 'rare', cls: G.player.cls, ilvl: 5 }), id: `lab-wear-${name}` };
}

/** The stores' filler: rings, which no step's drag fits. */
function filler(tag: string): Item {
  return { ...makeItem({ slot: 'ring', rarity: 'common', cls: G.player.cls, ilvl: 5 }), id: `lab-wear-${tag}` };
}

/** The hero dressed and his stores laid out for `step`: its stored piece in the inventory's target cell, rings in the
 *  rest, one cell left empty where it asks; the stash empty, or full of rings where it asks. */
function setUp(step: Step): void {
  const inventory: Grid = Array.from({ length: RUN.stores.inventory }, (_, at) => `lab-wear-ring-${at}`);
  inventory[TARGET_CELL] = `lab-wear-${step.stored}`;
  if (step.oneFree) inventory[FREE_CELL] = null;
  const stash: Grid = step.stashFull ? Array.from({ length: RUN.stores.stash }, (_, at) => `lab-wear-kept-${at}`) : [];
  const profile = G.profile;
  profile.equipped = {};
  for (const [slot, piece] of Object.entries(step.worn)) profile.equipped[slot as Slot] = pieceOf(piece);
  profile.inventory = inventory.flatMap((id, at) => {
    if (id === null) return [];
    return [at === TARGET_CELL ? pieceOf(step.stored) : filler(`ring-${at}`)];
  });
  profile.stash = stash.map((_, at) => filler(`kept-${at}`));
  profile.cells = { inventory, stash };
  saveProfile(profile);
  floaters.clearFloaters();
}

/** What the floating texts say now (none read on a commit without `floatersSaying`, main's: a named import of it
 *  would stop the page loading on an A/B's other side). */
function saying(): string[] {
  const read = (floaters as Record<string, unknown>).floatersSaying as (() => string[]) | undefined;
  return read?.() ?? [];
}

/** The page element a drag's or a click's end names. */
async function endOf(lab: Lab, end: End): Promise<HTMLElement> {
  if (end === 'cell') return cellShown(lab, 'inventory', TARGET_CELL);
  const slot = document.querySelector<HTMLElement>(`.eslot[data-slot="${end.slot}"]`);
  if (!slot) throw new Error(`wearswaps: no equipment slot ${end.slot}`);
  if (!seenOf(slot)) {
    slot.scrollIntoView({ block: 'nearest' });
    await lab.step(FOLLOW_FRAMES);
  }
  return slot;
}

/** Whether a drop on `end` is lit while held: the slot itself, or the cell or its whole grid. */
function litAt(end: End, element: HTMLElement): boolean {
  if (element.classList.contains('droppable')) return true;
  return end === 'cell' && (document.getElementById('inventory')?.classList.contains('droppable') ?? false);
}

/** What he wears, by slot, as the steps name the pieces (an unknown piece by its id). */
function wornNow(): Partial<Record<Slot, string>> {
  const worn: Partial<Record<Slot, string>> = {};
  for (const [slot, it] of Object.entries(G.profile.equipped)) worn[slot as Slot] = it.id.replace('lab-wear-', '');
  return worn;
}

const asText = (worn: Partial<Record<Slot, string>>): string => JSON.stringify(worn);

/** The step's drag, made as a player makes it, and whether what took it was lit while held; or its click. */
async function act(lab: Lab, step: Step, moments: Pictured[]): Promise<boolean> {
  const from = await endOf(lab, step.from);
  if (!step.to) {
    // (a right click: a left one wears and takes off nothing)
    await lab.clickOn(from, 'right');
    await lab.step(FOLLOW_FRAMES);
    if (step.picture) moments.push(await lab.screen(step.picture, [step.name]));
    return false;
  }
  const end = step.to;
  const to = await endOf(lab, end);
  let lit = false;
  const held = async () => {
    lit = litAt(end, to);
    if (step.picture) moments.push(await lab.screen(step.picture, [`${step.name}, held`], panelsClip()));
  };
  await dragTo(lab, middleOf(from), middleOf(to), held);
  return lit;
}

/** One step laid out, made and judged; its line. */
async function run(lab: Lab, step: Step, problems: string[], moments: Pictured[]): Promise<string> {
  await showPanels(lab, step.away ? 'inventory' : 'chest');
  setUp(step);
  const before = (await gridsNow(lab)).inventory;
  const lit = await act(lab, step, moments);
  const after = (await gridsNow(lab)).inventory;
  const said = saying();
  const wears = asText(wornNow());
  const expected = asText(step.wears ?? step.worn);
  const fail = (what: string) => problems.push(`${step.name}: ${what}`);
  if (wears !== expected) fail(`he wears ${wears}, not ${expected}`);
  if (step.to && lit !== Boolean(step.wears)) {
    fail(step.wears ? 'the drop was dark while held' : 'a refused drop was lit');
  }
  if (step.says && !said.includes(step.says)) {
    fail(`"${step.says}" wasn't said (said: ${said.join(', ') || 'nothing'})`);
  }
  const placed = new Map(Object.entries(step.cells ?? {}).map(([at, piece]) => [Number(at), `lab-wear-${piece}`]));
  for (const [at, id] of placed) if (after[at] !== id) fail(`cell ${at} holds ${after[at]}, not ${id}`);
  const stashed = step.stashed && `lab-wear-${step.stashed}`;
  if (stashed && !G.profile.stash.some((it) => it.id === stashed)) fail(`${step.stashed} isn't in the stash`);
  const moved = before.filter((id, at) => !placed.has(at) && id !== null && after[at] !== id
    && id !== `lab-wear-${step.stored}`);
  if (moved.length) fail(`${moved.length} other items moved (${moved.slice(0, 3).join(', ')})`);
  const count = after.filter((id) => id !== null).length;
  const how = step.to ? `the drop ${lit ? 'lit' : 'dark'}` : `said ${said.join(', ') || 'nothing'}`;
  return `${step.name}: wears ${wears}, ${how}, ${count}/${after.length} held, `
    + `${G.profile.stash.length} in the stash, ${moved.length} others moved`;
}

/** The canaries' flags on `menus`, where this commit has them (main's hasn't: a named import would stop the page). */
function canaryFlags(): { swaps?: { on: boolean }; silent?: { on: boolean } } {
  const flags = menus as Record<string, unknown>;
  const flag = (name: string) => flags[name] as { on: boolean } | undefined;
  return { swaps: flag('WORN_SWAPS'), silent: flag('SAY_FULL') };
}

/** what each canary plants, as its report says it */
const CANARIES: Record<WearCanary, string> = {
  swaps: 'worn gear never swaps',
  silent: 'nothing said where a click is refused',
};

/** The step each canary must fail. */
const caughtBy = (canary: WearCanary): Step => STEPS.find((step) => (canary === 'swaps' ? step.to : step.says))!;

/** Drag equipment on and off with no spare inventory cell. */
export async function wearSwaps(lab: Lab, options: WearSwapsOptions): Promise<Report> {
  await lab.setup(options.fixture);
  if (G.player.cls.id !== 'warrior') throw new Error('wearswaps needs --class warrior (its two-handers and shields)');
  // (the set-up starts a run: the chest is the village's)
  if (G.mode !== 'menu') await toLobby(lab);
  const flags = canaryFlags();
  const planted = options.canary ? flags[options.canary] : undefined;
  if (options.canary && !planted) throw new Error(`wearswaps: this tree can't plant the canary ${options.canary}`);
  const turned = await openChest(lab);
  if (planted) planted.on = false;
  const problems: string[] = [];
  const lines: string[] = [];
  const moments: Pictured[] = [];
  try {
    for (const step of STEPS) lines.push(await run(lab, step, problems, moments));
  } finally {
    if (planted) planted.on = true;
    closeChest(turned);
  }
  const text = lines.join('\n');
  if (!options.canary) return { text, problems, moments };
  const what = CANARIES[options.canary];
  const caught = problems.some((problem) => problem.startsWith(caughtBy(options.canary!).name));
  return {
    text: `${text}\ncanary (${what}): ${problems.length} problems`,
    problems: caught ? [] : [`the canary (${what}) went unseen`],
  };
}
