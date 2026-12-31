// `lab curiosave`: the save slot's curios kept through what a player does (src/loot/decor.ts; from play, Kenneth's:
// "does not seem that the curios save very well"). Every hero of slots 1 and 2 starts with no curios, the hero in play
// carrying gear to pay with. Then, as the game's own screens do it (the buying card's `buyDecor`, the curios menu's
// `placed`, `autoPlaced` and `keepArrangement`), curios are bought, set out, moved and put away, by the hero in play
// and by another, between the hero switched by the selection screen (`closeHeroSelect`, as a pick), the save slot
// switched by its screen's Play and back, a run banked and one lost, and another tab writing a hero's save. After each
// step what the slot owns and where each piece stands is read three ways: as the game in play has it (`G.profile`),
// as a reload reads it (every save let go and read again from storage), and as the house shows it once walked into
// (`homeDecor`). Each must be what was last kept. `--canary` puts back the stored save of one step's keeping, as a
// write left out, which must be caught.
import { G } from '../../../src/state';
import { CLASS_IDS, CLASSES } from '../../../src/data/classes/index';
import { DECOR, DECOR_IDS, SPOT_IDS, type DecorId, type SpotId } from '../../../src/data/decor';
import {
  arrangementOf, autoPlaced, buyDecor, collectDelivery, keepArrangement, payFor, placed, slotCopies, type Arrangement,
} from '../../../src/loot/decor';
import { loadProfile, peekProfile, saveProfile, savedClass } from '../../../src/loot/profile';
import { forgetSaves } from '../../../src/loot/savesKept';
import { saveKey, saveSlot } from '../../../src/loot/saveSlots';
import { makeItem } from '../../../src/loot/items';
import { hurtPlayer } from '../../../src/combat/damage';
import { closeHeroSelect, openHeroSelect } from '../../../src/ui/heroSelect';
import { openSaves } from '../../../src/ui/saves';
import { homeDecor } from '../../../src/world/homeDecor';
import { toLobby } from './hallMoves';
import { goInto, goOut } from './decorStand';
import type { Lab, Report } from './lab';
import type { Profile } from '../../../src/types';

/** Save slot conditions for checking curio persistence. */
export interface CurioSavesOptions {
  /** put back one step's stored save as it was before its keeping, which must be caught */
  canary?: boolean;
}

/** frames the lab waits on a step of the game's (a run's start, a summary, a slot's switch) */
const WAIT = 900;
/** frames let pass after a step, so whatever the game does after it is done */
const AFTER = 20;
/** the slots the fixture uses: the one played and the one switched to and back */
const SLOTS = [1, 2] as const;
/** the step whose keeping the canary leaves out */
const CANARY_STEP = 'moved';

/** What the slot holds as the measure kept it: how many of each curio, and which stands where. */
interface Kept {
  copies: Map<DecorId, number>;
  shown: Arrangement;
}

/** A map's entries as words, sorted: `a 1, b 2`. */
const wordsOf = (map: ReadonlyMap<string, unknown>): string =>
  [...map].map(([key, value]) => `${key} ${value}`).sort().join(', ') || 'none';

/** Whether two maps hold the same entries. */
const sameMap = (a: ReadonlyMap<string, unknown>, b: ReadonlyMap<string, unknown>): boolean =>
  a.size === b.size && [...a].every(([key, value]) => b.get(key) === value);

/** The curios the house shows, by spot, as it was last dressed. */
function shownInHouse(): Arrangement {
  const shown: Arrangement = new Map();
  for (const piece of homeDecor()) if (piece.shown && piece.spot) shown.set(piece.spot, piece.id);
  return shown;
}

/** The slot as a reload reads it: every kept save let go, the hero in play read again from storage. */
function asReloaded(): Kept {
  forgetSaves();
  const hero = loadProfile(savedClass(G.profile.classId));
  return { copies: slotCopies(hero), shown: arrangementOf(hero) };
}

/** Every hero of slots 1 and 2 with no curios bought or arranged; then the slot in play again. */
function clearCurios(): void {
  for (const slot of SLOTS) {
    for (const id of CLASS_IDS) {
      const hero = id === G.profile.classId && slot === saveSlot() ? G.profile : peekProfile(id, slot);
      if (!hero) continue;
      delete hero.decor;
      delete hero.decorShown;
      saveProfile(hero, slot);
    }
  }
  forgetSaves();
}

/** `count` legendaries of the hero in play's class, in his inventory, to pay with. */
function giveGear(count: number): void {
  const cls = CLASSES[G.profile.classId];
  const gear = Array.from({ length: count }, () => makeItem({ cls, rarity: 'legendary', ilvl: 20 }));
  G.profile.inventory = [...gear, ...G.profile.inventory].slice(0, 40);
  saveProfile(G.profile);
}

/** The cheapest curios of the data that aren't given (the circlet), `count` of them. */
function cheapest(count: number): DecorId[] {
  const sold = DECOR_IDS.filter((id) => !DECOR[id].special);
  return [...sold].sort((a, b) => DECOR[a].price - DECOR[b].price).slice(0, count);
}

/** A spot no curio stands on in `shown`. */
const freeSpot = (shown: Arrangement): SpotId => SPOT_IDS.find((spot) => !shown.has(spot))!;

/** The measure's run of steps: each does what a player does, then reads the slot three ways. */
class Steps {
  readonly lines: string[] = [];
  readonly problems: string[] = [];
  kept: Kept = { copies: new Map(), shown: new Map() };
  /** whether the canary's write has been left out */
  planted = false;

  constructor(private readonly lab: Lab, private readonly canary: boolean) {}

  /** What the slot holds as kept now: the copies counted again, `shown` its arrangement. */
  keep(shown: Arrangement): void {
    this.kept = { copies: slotCopies(G.profile), shown: new Map(shown) };
  }

  /** The heroes' saves put back as `before` held them, as a write left out (the canary's, at its step alone). */
  plant(name: string, before: Map<string, string | null>): void {
    if (!this.canary || name !== CANARY_STEP) return;
    for (const [key, text] of before) {
      if (localStorage.getItem(key) === text) continue;
      if (text === null) localStorage.removeItem(key);
      else localStorage.setItem(key, text);
      this.planted = true;
    }
    forgetSaves();
  }

  /** After step `name`: the slot as the game in play has it, as a reload reads it, held to what was kept. */
  read(name: string): void {
    const live: Kept = { copies: slotCopies(G.profile), shown: arrangementOf(G.profile) };
    const reloaded = asReloaded();
    const where = `slot ${saveSlot()}, ${G.profile.classId}`;
    this.lines.push(`${name} (${where}): owned ${wordsOf(this.kept.copies)}; shown ${wordsOf(this.kept.shown)}`);
    this.hold(name, 'in play', live);
    this.hold(name, 'reloaded', reloaded);
  }

  /** Problems where `seen` isn't what was kept. */
  private hold(name: string, how: string, seen: Kept): void {
    if (!sameMap(seen.copies, this.kept.copies)) {
      this.problems.push(`${name}: ${how}, the slot owns ${wordsOf(seen.copies)}, kept ${wordsOf(this.kept.copies)}`);
    }
    if (!sameMap(seen.shown, this.kept.shown)) {
      this.problems.push(`${name}: ${how}, the house shows ${wordsOf(seen.shown)}, kept ${wordsOf(this.kept.shown)}`);
    }
  }

  /** Step `name`: `act` done, the canary's write left out where it's this step, a few frames let pass, then read. */
  async step(name: string, act: () => Promise<void> | void): Promise<void> {
    const before = this.storedHeroes();
    await act();
    this.plant(name, before);
    await this.lab.step(AFTER);
    this.read(name);
  }

  /** Every hero's save as stored now, by key. */
  private storedHeroes(): Map<string, string | null> {
    const keys = Object.keys(localStorage).filter((key) => key.includes('.profile.'));
    return new Map(keys.map((key) => [key, localStorage.getItem(key)]));
  }
}

/** Curio `id` bought by the hero in play as the buying card buys it: the least of his gear that pays. */
function buy(steps: Steps, id: DecorId): void {
  const pay = payFor(G.profile, id).map(item => item.id);
  if (!buyDecor(G.profile, id, pay, Date.now()))
    throw new Error(`curiosave: ${id} couldn't be bought (${pay.length} pieces)`);
  collectDelivery(G.profile, Infinity);
  steps.keep(arrangementOf(G.profile));
}

/** `shown` kept by the curios menu, as each of its changes is. */
function arrange(steps: Steps, shown: Arrangement | null): void {
  if (!shown) throw new Error('curiosave: the menu refused the move');
  keepArrangement(G.profile, shown);
  steps.keep(shown);
}

/** Hero `id` picked on the selection screen, as a player picks him. */
async function pickHero(lab: Lab, id: string): Promise<void> {
  openHeroSelect(id);
  await lab.step(AFTER);
  closeHeroSelect({ id, profile: peekProfile(id, saveSlot()) ?? loadProfile(id) });
  await lab.until(() => G.profile.classId === id, WAIT, `curiosave: ${id} never came to be played`);
}

/** Save slot `n` played from the save slots' screen, as its Play button plays it. */
async function playSlot(lab: Lab, n: number): Promise<void> {
  openSaves(true);
  await lab.step(2);
  const play = document.querySelector<HTMLElement>(`#saves .sv-pane[data-slot="${n}"] .sv-play`);
  if (!play) throw new Error(`curiosave: the save slots' screen has no Play for slot ${n}`);
  play.click();
  await lab.until(() => saveSlot() === n, WAIT, `curiosave: slot ${n} never came to be played`);
  openSaves(false);
}

/** A run started from the lobby by its Start, as the lab's set-up starts one, waited for till its countdown. */
async function intoRun(lab: Lab): Promise<void> {
  document.getElementById('btn-start')?.click();
  lab.letWavesCome();
  await lab.until(() => G.mode === 'run' && G.run?.phase === 'countdown', WAIT, 'curiosave: the run never started');
}

/** The run's first wave cleared with no fight and banked, the summary closed back to the village. */
async function bankRun(lab: Lab): Promise<void> {
  await intoRun(lab);
  const run = G.run!;
  run.timer = 0;
  await lab.until(() => run.phase === 'fighting', 60, 'curiosave: the countdown never ended');
  run.queue = [];
  run.boss = null;
  await lab.until(() => run.phase === 'cleared', 120, 'curiosave: the wave never cleared');
  await clickWhenShown(lab, '#decision .bank');
  await clickWhenShown(lab, '#btn-summary');
  await lab.until(() => G.mode === 'menu' && !G.run, WAIT, 'curiosave: the bank never went back to the village');
}

/** A run lost: the hero struck down in its first wave, the summary closed back to the village. */
async function loseRun(lab: Lab): Promise<void> {
  await intoRun(lab);
  const run = G.run!;
  run.timer = 0;
  await lab.until(() => run.phase === 'fighting', 60, 'curiosave: the countdown never ended');
  await lab.until(() => {
    if (G.player.alive) hurtPlayer(G.player, 1e7, 'physical');
    return !!document.querySelector<HTMLElement>('#btn-summary')?.checkVisibility();
  }, WAIT, 'curiosave: the hero never fell to a summary');
  await clickWhenShown(lab, '#btn-summary');
  await lab.until(() => G.mode === 'menu' && !G.run, WAIT, 'curiosave: the loss never went back to the village');
}

async function clickWhenShown(lab: Lab, selector: string): Promise<void> {
  await lab.until(() => !!document.querySelector<HTMLElement>(selector)?.checkVisibility(), WAIT,
    `curiosave: ${selector} never showed`);
  await lab.clickOn(document.querySelector<HTMLElement>(selector)!);
}

/** The `storage` event another tab's write of `key` sends this one, as the browser sends it (its new value and its
 *  old, this page's storage). */
function heardFromAnotherTab(key: string, oldValue: string | null): void {
  const newValue = localStorage.getItem(key);
  dispatchEvent(
    new StorageEvent('storage', { key, oldValue, newValue, storageArea: localStorage, url: location.href })
  );
}

/** Another tab of the game writing hero `id`'s save with curio `id` bought there and set out on a free spot. */
function anotherTabWrites(steps: Steps, classId: string, curio: DecorId): void {
  const other = loadProfile(classId);
  other.decor = [...(other.decor ?? []), curio];
  const shown = new Map(arrangementOf(G.profile));
  shown.set(freeSpot(shown), curio);
  other.decorShown = { spots: Object.fromEntries(shown), at: Date.now() + 1, v: 2 };
  // (written as that tab writes it, its storage event heard here as the browser sends it)
  const before = Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)] as const);
  saveProfile(other);
  const after = new Map(Object.keys(localStorage).map((key) => [key, localStorage.getItem(key)] as const));
  const written = before.find(([key, text]) => after.get(key) !== text)?.[0] ?? null;
  if (written) heardFromAnotherTab(written, before.find(([key]) => key === written)?.[1] ?? null);
  steps.kept = { copies: slotCopies(G.profile), shown };
}

/**
 * Another tab of the game playing the hero in play too (opened on him as this one holds him): there `act` changes his
 * curios and is saved, its storage event heard here; then this tab saves him, as its next change of anything does (a
 * bank, gear worn, a look picked). What the other tab did must still be his.
 */
async function sameHeroElsewhere(lab: Lab, steps: Steps, act: (theirs: Profile) => Arrangement): Promise<void> {
  const theirs = structuredClone(G.profile);
  const key = saveKey(`last-stand.profile.${theirs.classId}.v1`);
  const before = localStorage.getItem(key);
  const shown = act(theirs);
  saveProfile(theirs);
  if (localStorage.getItem(key) === before) throw new Error('curiosave: the other tab\'s save wrote nothing');
  heardFromAnotherTab(key, before);
  await lab.step(AFTER);
  steps.kept = { copies: slotCopies(theirs), shown };
  // (this tab's next save of him)
  saveProfile(G.profile);
}

/** The house walked into, and what it shows held to what was kept; then out again. */
async function houseShows(lab: Lab, steps: Steps, name: string): Promise<void> {
  await goInto(lab, 'home');
  const shown = shownInHouse();
  steps.lines.push(`${name}: the house dressed with ${wordsOf(shown)}`);
  if (!sameMap(shown, steps.kept.shown)) {
    steps.problems.push(
      `${name}: walked in, the house is dressed with ${wordsOf(shown)}, kept ${wordsOf(steps.kept.shown)}`
    );
  }
  await goOut(lab);
}

/** The save slot's curios after each thing a player does (the module's header says how). */
export async function curioSaves(lab: Lab, options: CurioSavesOptions): Promise<Report> {
  await lab.setup({});
  await toLobby(lab);
  const steps = new Steps(lab, !!options.canary);
  const first = G.profile.classId;
  const second = CLASS_IDS.find((id) => id !== first)!;
  const [a, b, c, d, e] = cheapest(5);
  if (saveSlot() !== 1) await playSlot(lab, 1);
  clearCurios();
  giveGear(12);
  steps.read('cleared');

  await steps.step('bought', () => buy(steps, a));
  await steps.step('bought another', () => buy(steps, b));
  await steps.step('moved', () =>
    arrange(steps, placed(arrangementOf(G.profile), a, freeSpot(arrangementOf(G.profile))))
  );
  await steps.step('put away', () => arrange(steps, placed(arrangementOf(G.profile), b, null)));
  await houseShows(lab, steps, 'house after putting away');
  await steps.step(`switched to the ${second}`, () => pickHero(lab, second));
  await steps.step(`bought by the ${second}`, () => {
    giveGear(12);
    buy(steps, c);
  });
  await steps.step(`moved by the ${second}`, () =>
    arrange(steps, placed(arrangementOf(G.profile), a, freeSpot(arrangementOf(G.profile))))
  );
  await steps.step(`switched back to the ${first}`, () => pickHero(lab, first));
  await houseShows(lab, steps, 'house after switching back');
  await steps.step('auto-placed', () => arrange(steps, autoPlaced([...slotCopies(G.profile).keys()])));
  await steps.step('slot 2 and back', async () => {
    await playSlot(lab, 2);
    await playSlot(lab, 1);
  });
  await steps.step('a run banked', () => bankRun(lab));
  await steps.step('a run lost', () => loseRun(lab));
  await steps.step(`another tab's ${second}`, () => anotherTabWrites(steps, second, d));
  await steps.step(`put away after the other tab`, () => arrange(steps, placed(arrangementOf(G.profile), d, null)));
  await steps.step('bought in another tab of his', () => sameHeroElsewhere(lab, steps, (theirs) => {
    const pay = payFor(theirs, e).map((item) => item.id);
    if (!buyDecor(theirs, e, pay, Date.now())) throw new Error('curiosave: the other tab could not buy');
    collectDelivery(theirs, Infinity);
    return arrangementOf(theirs);
  }));
  await steps.step('moved in another tab of his', () => sameHeroElsewhere(lab, steps, (theirs) => {
    const shown = placed(arrangementOf(theirs), e, freeSpot(arrangementOf(theirs)))!;
    theirs.decorShown = { spots: Object.fromEntries(shown), at: Date.now() + 2, v: 2 };
    return shown;
  }));
  await houseShows(lab, steps, 'house at the end');

  const lines = steps.lines;
  if (!options.canary) return { text: lines.join('\n'), problems: steps.problems };
  const caught = steps.planted && steps.problems.some((p) => p.startsWith(CANARY_STEP));
  lines.push(`canary: the "${CANARY_STEP}" step's write left out ${caught ? 'caught' : 'missed'}`
    + `${steps.planted ? '' : ' (never planted)'}`);
  return { text: lines.join('\n'), problems: caught ? [] : ['the canary\'s write left out went unseen'] };
}
