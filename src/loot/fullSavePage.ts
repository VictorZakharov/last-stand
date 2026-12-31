// Slot 1 filled with everything a save can hold, and the game's own sync, for the check that the cloud takes it all
// (server/saves/test/fullSave.test.mjs, #505). Read off the game's own tables, so a new curio, foe or board is
// counted the day it's added, and `FullProfile` asks for every field of a profile, so a new one fails the typecheck
// until it's filled here. Nothing of the game imports this.
import { RUN } from '../data/balance';
import { BIOME_IDS } from '../data/biomes';
import { CHALLENGE_IDS } from '../data/challenges';
import { CLASSES, CLASS_IDS } from '../data/classes/index';
import { DISPLAY_MOST, SPOT_IDS, WARES } from '../data/decor';
import { ENEMIES } from '../data/enemies';
import { HAIR_COLOURS, looksOf } from '../data/heroLooks';
import { INSIGHT_DEFS } from '../data/insights';
import { RARITIES, SLOTS, STATS } from '../data/items';
import { STOCK_RARITIES } from '../data/merchant';
import { PARCHMENTS } from '../data/quests/hollis';
import { SPEAKERS } from '../data/talk';
import { TRIAL, TRIAL_IDS, trialKey } from '../data/trials';
import { furnishing, furnitureIds, type Layout } from '../furniture/data/furniture';
import { CUSTOM, FINISHES, designs } from '../furniture/data/joinery';
import type { TrialsQuestState } from '../game/trialsQuest';
import { TAG_MAX } from '../net/nameTag';
import type { ClassDef, Item, Profile, RarityId, Slot } from '../types';
import { shortId } from './itemId';
import { makeItem } from './items';
import { defaultLoadout } from './loadoutFit';
import { signedProfile } from './profileSum';
import { slimProfile } from './slim';
import { SEEN_LISTS, heroEntries, writeHero, writeSeen } from './slotData';

export { bankReceipt, cloudCredit, cloudStatus, initCloud, syncNow } from './cloud';
export { worth } from './merchant';
export { cellsOf, loadProfile } from './profile';
export { checkout, creditOf, eligible, quote } from './storeCredit';

/** Every field a hero's profile can have, those kept beside `Profile`'s own too. `cells` is a store's each. */
type FullProfile = Required<Profile> & { questTrials: Required<TrialsQuestState>; trialSkills: string[] };

/** the best three rarities, what a full bag comes to hold */
const BEST = RARITIES.slice(-3).map((r) => r.id);
/** a wave far enough in for every number on an item to have its digits */
const DEEP = 60;
/** who stood beside him, for a board's times */
const PARTY = ['Kenneth', 'Victor', 'Marshal'];
const DAY_MS = 24 * 60 * 60_000;

const whole = (least: number, most: number): number => least + Math.floor(Math.random() * (most - least + 1));
const one = <T>(list: readonly T[]): T => list[whole(0, list.length - 1)];
const times = <T>(count: number, make: (i: number) => T): T[] => Array.from({ length: count }, (_, i) => make(i));
/** `keys`, each with its own value */
const each = <K extends string, V>(keys: readonly K[], value: (key: K) => V): Record<K, V> =>
  Object.fromEntries(keys.map((key) => [key, value(key)])) as Record<K, V>;
/** a time in the last year (ms) */
const lately = (): number => Date.now() - whole(0, 365 * DAY_MS);

function shuffled<T>(list: readonly T[]): T[] {
  const left = [...list];
  return times(left.length, () => left.splice(whole(0, left.length - 1), 1)[0]);
}

/** An item as a run on the fight server drops it, with the id it gives (headless/fightPeer.ts) as his save keeps it:
 *  random digits nothing makes smaller, where `makeItem` counts its own up from the page's start, a run of them that
 *  gzip takes to nothing. */
function found(cls: ClassDef, rarity: RarityId, slot?: Slot): Item {
  return { ...makeItem({ cls, rarity, slot, ilvl: DEEP + whole(-9, 9) }), id: shortId(`o${times(32, () => whole(0, 15).toString(16)).join('')}`) };
}

/** The house laid out: every piece it can hold set down with the grid off, its finishes the player's own colours. */
function house(): Layout {
  const placed = each(furnitureIds, (id) => ({
    x: whole(-440, 440) / 100, z: whole(-350, 1200) / 100, turn: whole(0, 7),
    ...(furnishing(id).store && whole(0, 1) && { stored: true }),
  }));
  const own = (): number => CUSTOM + whole(0, CUSTOM - 1);
  return { ...placed, palette: { floor: own(), walls: own(), light: own(), colour: own(), stairs: FINISHES.stairs.length - 1 } };
}

/** As many curios out as may stand, each turned by hand. */
function display(): { spots: Record<string, string>; angles: Record<string, number> } {
  const wares = shuffled(WARES);
  const spots = shuffled(SPOT_IDS).slice(0, DISPLAY_MOST);
  return { spots: each(spots, (spot) => wares[spots.indexOf(spot)]), angles: each(spots, () => whole(1, 3599) / 10) };
}

/** A hero with nothing left to fill: both stores of the best gear, everything Odo sells bought, the house and its three
 *  saved layouts his, every board of the War Table held, everyone talked out and every foe studied. */
function fullProfile(cls: ClassDef): FullProfile {
  const inventory = times(RUN.stores.inventory, () => found(cls, one(BEST)));
  const stash = times(RUN.stores.stash, () => found(cls, one(BEST)));
  const worn = SLOTS.filter((slot) => !cls.excludeSlots?.includes(slot));
  const foes = Object.keys(ENEMIES) as (keyof typeof ENEMIES)[];
  const boards = [...TRIAL_IDS, ...CHALLENGE_IDS].flatMap((mode) => BIOME_IDS.map((biome) => trialKey(mode, biome)));
  const curios = shuffled(WARES);
  return {
    classId: cls.id,
    equipped: each(worn, (slot) => found(cls, one(BEST), slot)),
    inventory,
    stash,
    // (where the player left each, not the order they came in)
    cells: { inventory: shuffled(inventory.map(({ id }) => id)), stash: shuffled(stash.map(({ id }) => id)) },
    records: {
      bestWave: DEEP, bestBanked: each(BIOME_IDS, () => whole(30, DEEP)), bestReached: each(BIOME_IDS, () => whole(30, DEEP)),
      runs: whole(1e3, 1e4), banked: whole(1e4, 1e5), bestScore: whole(1e6, 1e7), kills: whole(1e5, 1e6),
      time: whole(1e5, 1e6),
      chronicle: {
        deaths: whole(100, 999), banks: whole(100, 999), mostWaves: whole(10, 99), longestRun: whole(1e3, 1e4),
        mostKills: whole(100, 9999), mostDealt: whole(1e6, 1e7), dealt: whole(1e8, 1e9), revives: whole(10, 999),
        coopRuns: whole(100, 999), casts: each(cls.skills.map(({ impl }) => impl), () => whole(1e3, 1e5)),
        bankedBy: each(RARITIES.map(({ id }) => id), () => whole(100, 1e4)),
        bosses: each(foes.filter((id) => ENEMIES[id].boss), () => whole(10, 999)),
      },
      trials: each(boards, () => times(TRIAL.kept, () => ({
        t: whole(3000, 36_000) / 10, at: lately(), with: PARTY, reached: whole(10, 99),
      }))),
    },
    // (a Patch room's alone, and Patch saves never come here)
    banks: [],
    saved: Date.now(),
    merchant: { stock: STOCK_RARITIES.map((rarity) => found(cls, rarity)), restockedAt: whole(1e3, 1e4) },
    decor: curios,
    curioOrders: Object.fromEntries(curios.map((id) => [`${cls.id}/${id}/${lately()}`, { id, at: 0 }])),
    decorShown: { ...display(), at: lately(), v: 2 },
    furnitureOrders: each(designs, () => 0),
    furniture: { at: lately(), layout: house() },
    homePlans: times(3, (i) => ({ name: `Layout ${i + 1}`, at: lately(), layout: house(), ...display() })),
    odoSold: { day: Math.floor(Date.now() / DAY_MS), spots: times(6, (i) => i) },
    look: { preset: looksOf(cls.model)[0]?.id ?? '', hair: HAIR_COLOURS[0].id },
    chess: { rating: whole(800, 3000), games: whole(100, 999), won: whole(10, 99), lost: whole(10, 99), drawn: whole(10, 99) },
    starterGiven: true,
    talk: each(Object.keys(SPEAKERS), (id) => ({
      visits: whole(10, 99), heard: shuffled(Object.keys(SPEAKERS[id].nodes)),
      next: each(Object.keys(SPEAKERS[id].nodes).filter((node) => SPEAKERS[id].nodes[node].takes), () => whole(1, 9)),
    })),
    questHollis: { started: true, collected: shuffled(PARCHMENTS).map(({ id }) => id), done: true },
    questChallenges: { done: true },
    questWagon: { done: true },
    questTrials: { started: true, found: true, touched: true, done: true, key: true, open: true, woke: true },
    trialSkills: cls.skills.map(({ impl }) => impl),
    insights: {
      met: [...foes].sort(), shelfSeen: true, last: foes[0],
      known: each(Object.keys(INSIGHT_DEFS), () => ({ used: Math.random() * 1e5, on: whole(0, 1) === 1, studied: whole(1, 99) })),
    },
  };
}

/** A hero's every entry: his profile as the game stores it beside the slot's `others`, a loadout for each way of
 *  holding his gear, his stash filter on every stat. A PR preview's marks of the test gear it gave are left out:
 *  production writes none. */
function fullHero(classId: string, p: Profile, others: Profile[]): Record<string, string> {
  const cls = CLASSES[classId];
  const named = (part: string) => heroEntries(classId).map(({ name }) => name).filter((name) => name.includes(part));
  return {
    ...each(named('.profile.'), () => signedProfile(slimProfile(p, others))),
    ...each(named('.stash-filter.'), () => JSON.stringify(Object.keys(STATS))),
    ...each(named('-loadout-'), () => JSON.stringify(defaultLoadout(cls))),
  };
}

/** `p` as a hero who has played long and never furnished: his gear, records and quests, no house, curio or board. */
function unhoused(p: FullProfile): Profile {
  const { furniture: _h, homePlans: _l, decorShown: _d, furnitureOrders: _f, decor: _c, curioOrders: _o, ...rest } = p;
  return { ...rest, records: { ...rest.records, trials: undefined } };
}

/** Slot 1 filled: every class's hero, and what they share; without a `house`, a late save as most are. */
export function fillSlot(house = true): void {
  const heroes: Profile[] = CLASS_IDS.map((id) => fullProfile(CLASSES[id])).map((p) => (house ? p : unhoused(p)));
  for (const p of heroes) writeHero(p.classId, 1, fullHero(p.classId, p, heroes.filter((other) => other !== p)));
  localStorage.setItem('last-stand.name.v1', 'W'.repeat(TAG_MAX));
  localStorage.setItem('last-stand.colour.v1', 'crimson');
  for (const id of CLASS_IDS) localStorage.setItem(`last-stand.portrait.${id}.v1`, `${id}-11`);
  for (const name of SEEN_LISTS) writeSeen(name, 1, JSON.stringify([...BIOME_IDS, 'ruins', 'chamber', 'key']));
}
