// tools/lab's cloud saves (`npm run lab -- cloud`): a device's side of the check, in its page. Its save slots seeded as
// the game keeps them (src/loot/slotData.ts: a slot's every entry written as one), each hero told apart by the ids of
// the items in his stash (a tag each, `A2-mage`), a hero's stash added to as play does (`saveProfile`, which touches
// the cloud's sync), the cloud's state and the dialog as the player sees them, and the bar and the dialog held to the
// window (src/ui/AGENTS.md: nothing past its edges, nothing over another). The node side drives the screens
// (tools/lab/node/cloud.mjs).
import { Vec3 } from './sceneApi.ts';
import { boxOf, seenOf } from './lab';
import { cardFault } from './toastCard';
import { screenMaking } from './uiFlicker';
import { CLASS_IDS } from '../../../src/data/classes/index';
import { villageObject } from '../../../src/game/village';
import { groundHeight } from '../../../src/world/ground';
import { showVillageCard } from '../../../src/ui/villageCard';
import { CLASS_ENTRY, readHero, writeHero, writeSlot, type Entries } from '../../../src/loot/slotData';
import { SKILL_KEYS, loadLoadout, weaponStyle } from '../../../src/loot/loadout';
import { gearOf } from '../../../src/loot/items';
import { writeCookie } from '../../../src/core/cookies';
import { loadProfile, peekProfile, saveProfile } from '../../../src/loot/profile';
import { SAVE_SLOTS, saveKey, saveSlot, setSaveSlot } from '../../../src/loot/saveSlots';
import * as slotData from '../../../src/loot/slotData';
import * as cloud from '../../../src/loot/cloud';
import { chill, isReadying, markWarm, readyingLabel } from '../../../src/game/warm';
import { dialogBackup } from '../../../src/ui/cloudSaves';
import { drawnFor } from '../../../src/ui/kit/press';
import { openSaves } from '../../../src/ui/saves';
import { matchesFilter } from '../../../src/ui/stashFilter';
import { volumeSettings } from '../../../src/core/audio';
import { betaOn } from '../../../src/core/betaFeatures';
import { enterRoom } from '../../../src/game/rooms';
import { homeDecor } from '../../../src/world/homeDecor';
import { arrangementOf, keepArrangement } from '../../../src/loot/decor';
import type { DecorId, SpotId } from '../../../src/data/decor';
import { G } from '../../../src/state';
import type { Item, Profile } from '../../../src/types';

/** a slot's heroes, by class: the tag of each item in his inventory and his stash */
export type SlotHeroes = Record<string, string[]>;

/** each slot's heroes, by its number */
export type Slots = Record<number, SlotHeroes>;

/** the profile's entry, as slot 1 names it (slotData.ts names every entry so) */
const profileEntry = (classId: string): string => `last-stand.profile.${classId}.v1`;

/** A hero's profile as a fresh one is made, with his stash holding `tags` alone (each a copy of an item he wears). */
function heroWith(classId: string, tags: string[]): Profile {
  const profile = structuredClone(loadProfile(classId));
  const worn = Object.values(profile.equipped).find((item): item is Item => Boolean(item));
  if (!worn) throw new Error(`lab: cloud: a fresh ${classId} wears nothing to copy into his stash`);
  profile.stash = tags.map((tag) => ({ ...structuredClone(worn), id: tag }));
  // (the hero loaded carries what he carries: a seeded hero holds his tags alone)
  profile.inventory = [];
  return profile;
}

/** Every slot written as `slots` gives it (a slot not given left empty), its class the first hero's. */
export function cloudSeed(slots: Slots): void {
  for (const slot of SAVE_SLOTS) {
    const heroes = slots[slot] ?? {};
    const entries: Entries = {};
    for (const [classId, tags] of Object.entries(heroes)) {
      entries[profileEntry(classId)] = JSON.stringify(heroWith(classId, tags));
    }
    const first = Object.keys(heroes)[0];
    if (first) entries[CLASS_ENTRY] = first;
    writeSlot(slot, entries);
  }
}

/**
 * The hero stood at the village's chronicle with its card open, as using it leaves him: the card holds the Save
 * slot button there. The command clicked the button where the village hides it, and stopped at its first step.
 */
export function cloudAtChronicle(): void {
  const chronicle = villageObject('chronicle');
  if (!chronicle) throw new Error('lab: cloud: the village has no chronicle to open the save slots from');
  const [x, z] = chronicle.stand;
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), 0);
  showVillageCard(chronicle);
}

/** The tags of a hero's items in both his stores: a save from before the stores were split (as `heroWith` seeds
 *  him, his stash alone) has his items shared out into the inventory as he's loaded (src/loot/stores.ts), and read
 *  from the stash alone every hero came out empty (#1116). */
const tagsOf = (profile: Profile): string[] => [...(profile.inventory ?? []), ...profile.stash].map((item) => item.id);

/** A slot's heroes, from what it holds now. */
function heroesIn(slot: number): SlotHeroes {
  const heroes: SlotHeroes = {};
  for (const classId of CLASS_IDS) {
    const profile = peekProfile(classId, slot);
    if (profile) heroes[classId] = tagsOf(profile);
  }
  return heroes;
}

/** Every slot's heroes, from what this device holds now. */
export function cloudSlots(): Slots {
  const slots: Slots = {};
  for (const slot of SAVE_SLOTS) slots[slot] = heroesIn(slot);
  return slots;
}

/** An item tagged `tag` added to slot 1's hero of `classId`, saved as play saves it (the cloud's sync touched). */
export function cloudAddItem({ classId, tag }: { classId: string; tag: string }): void {
  const entries = readHero(classId, 1);
  const stored = entries[profileEntry(classId)];
  if (!stored) throw new Error(`lab: cloud: slot 1 has no ${classId} to add ${tag} to`);
  const profile = JSON.parse(stored) as Profile;
  const worn = Object.values(profile.equipped).find((item): item is Item => Boolean(item));
  if (!worn) throw new Error(`lab: cloud: slot 1's ${classId} wears nothing to copy`);
  profile.stash.push({ ...structuredClone(worn), id: tag });
  // (saveProfile writes the slot in play's: slot 1, which the lab's boot plays)
  saveProfile({ ...profile, classId });
}

/** The hero in play as the game holds him in memory: his class and his items' tags (what a save of his writes). */
export function cloudInPlay(): { classId: string; tags: string[] } {
  return { classId: G.profile.classId, tags: tagsOf(G.profile) };
}

/** An item tagged `tag` added to the hero in play and saved as play saves him: from memory (a bank, gear taken off
 *  the floor), not from his slot's stored copy. `drop` (a canary's) takes the item of that tag out of him first. */
export function cloudPlay({ tag, drop = '' }: { tag: string; drop?: string }): void {
  const worn = Object.values(G.profile.equipped).find((item): item is Item => Boolean(item));
  if (!worn) throw new Error(`lab: cloud: the ${G.profile.classId} in play wears nothing to copy`);
  if (drop) {
    G.profile.stash = G.profile.stash.filter((item) => item.id !== drop);
    G.profile.inventory = G.profile.inventory.filter((item) => item.id !== drop);
  }
  G.profile.stash.push({ ...structuredClone(worn), id: tag });
  saveProfile(G.profile);
}

/** what a save slot's pick may wait for (`useSlot` in src/main.ts) */
const SLOT_NEEDS = ['heroes', 'fight'] as const;
/** the key slot 2's hero has nothing on, so his keys are told from slot 1's */
const BARE_KEY = SKILL_KEYS[2];
/** the hero in play as the device was last made cold (`cloudCold`) */
let heroBefore: typeof G.player | null = null;

/** The other heroes' programs and the fight's cold again, as on a slow device's first minutes, and the hero in play
 *  noted: what waits for them waits till `cloudWarmAgain`. */
export function cloudCold(): void {
  for (const need of SLOT_NEEDS) chill(need);
  heroBefore = G.player;
}

/** Those programs warm again, once this call has answered: a pick they held builds another class's hero at once, and
 *  the browser let go of the promise of the call that set it off meanwhile ("Promise was collected", which Playwright
 *  says as "Execution context was destroyed"), so the canary's `slots`
 * stopped there and nothing after it was played. */
export function cloudWarmAgain(): void {
  setTimeout(() => { for (const need of SLOT_NEEDS) markWarm(need); }, 0);
}

/** `slot`'s hero of the class in play given keys of his own, one of them bare. `lastClass`: the class the slot was
 *  last played with, if another (a canary's: its pick then waits for that hero's programs). */
export function cloudOwnKeys({ slot, lastClass = '' }: { slot: number; lastClass?: string }): void {
  const { cls } = G.player;
  const stored = peekProfile(cls.id, slot);
  if (!stored) throw new Error(`lab: cloud: slot ${slot} has no ${cls.id} to give keys to`);
  const gear = gearOf(cls, stored.equipped);
  const style = weaponStyle(cls, gear);
  const keys = { ...loadLoadout(cls, gear, slot), [BARE_KEY]: null };
  const entry = `last-stand-loadout-${cls.id}${style ? `-${style}` : ''}`;
  writeHero(cls.id, slot, { ...readHero(cls.id, slot), [entry]: JSON.stringify(keys) });
  if (lastClass) saveClassOf(slot, lastClass);
}

/** The class `slot` was last played with, written as the lobby's pick writes it. */
function saveClassOf(slot: number, classId: string): void {
  writeCookie(saveKey(CLASS_ENTRY, slot), classId);
}

/** How the slot in play is played since the device was made cold (`cloudCold`). */
export interface SlotPlay {
  slot: number;
  /** what the lobby's loading bar says it readies, '' with nothing waiting */
  readying: string;
  /** the hero is the one there was, not one built since */
  sameHero: boolean;
  /** nothing on the key slot 2's hero has bare */
  bareKey: boolean;
  tags: string[];
}

/** Read the current slot’s play state for the cloud comparison. */
export function cloudSlotPlay(): SlotPlay {
  return {
    slot: saveSlot(),
    readying: cloudReadying(),
    sameHero: G.player === heroBefore,
    bareKey: G.player.loadout[BARE_KEY] === null,
    tags: tagsOf(G.profile).sort(),
  };
}

/** the sync's pace (src/loot/cloudPace.ts), where the commit has it */
const PACES = import.meta.glob<{ PACE: { limits: readonly unknown[] } }>('../../../src/loot/cloudPace.ts');

/** The sync's writes left unpaced on this device: the scenarios play hours of saves in a minute, against the lab's
 *  saves service, which allows as much (node/savesService.mjs). */
export async function cloudUnpaced(): Promise<void> {
  for (const load of Object.values(PACES)) (await load()).PACE.limits = [];
}

/** which battlegrounds' first-visit scenes this device counts as seen (src/game/biomeIntroSeen.ts), where the commit
 *  has it */
const INTROS_SEEN = import.meta.glob<{
  introSeen: (biome: 'crypt' | 'forest') => boolean;
  seeIntro: (biome: 'crypt' | 'forest') => void;
  forgetIntros: () => void;
}>('../../../src/game/biomeIntroSeen.ts');

/** The intros' seen list as the game keeps it (it throws where the commit has none). */
async function introsSeen() {
  const load = Object.values(INTROS_SEEN)[0];
  if (!load) throw new Error('lab: cloud: this commit keeps no biome intros seen (src/game/biomeIntroSeen.ts)');
  return load();
}

/** Every battleground's first-visit scene forgotten on this device, as `?intro=reset` forgets them. */
export async function cloudIntrosForget(): Promise<void> {
  (await introsSeen()).forgetIntros();
}

/** A run begun in `biome` by its portal, as `beginIntro` (src/game/biomeIntro.ts) takes it for its scene: whether
 *  the scene plays (not seen yet), and seen from then on. */
export async function cloudIntroEnter(biome: 'crypt' | 'forest'): Promise<boolean> {
  const seen = await introsSeen();
  if (seen.introSeen(biome)) return false;
  seen.seeIntro(biome);
  return true;
}

/** The battlegrounds whose scene would play on this device now (not seen), in order. */
export async function cloudIntrosDue(): Promise<string[]> {
  const seen = await introsSeen();
  return (['crypt', 'forest'] as const).filter((biome) => !seen.introSeen(biome));
}

/** a scene of the Trials' seen once by the player (src/game/discovered.ts `Discovery`) */
type Discovery = 'ruins' | 'chamber' | 'key';

/** what the player has discovered (src/game/discovered.ts), where the commit has it */
const DISCOVERIES = import.meta.glob<{
  discovered: (scene: Discovery) => boolean;
  discover: (scene: Discovery) => void;
  forgetDiscovered: (scene?: Discovery) => void;
}>('../../../src/game/discovered.ts');

/** What's been discovered, as the game keeps it (it throws where the commit has none). */
async function discoveries() {
  const load = Object.values(DISCOVERIES)[0];
  if (!load) throw new Error('lab: cloud: this commit keeps no discoveries (src/game/discovered.ts)');
  return load();
}

/** Every Trials' scene forgotten on this device, as PR 1286's reset forgets them. */
export async function cloudDiscoveriesForget(): Promise<void> {
  (await discoveries()).forgetDiscovered();
}

/** A Trials' scene come to, as its own module takes it (game/keyScene.ts, ruinsWake.ts, trialsQuest.ts): whether it
 *  plays (not discovered yet), and discovered from then on. Read as the game reads it, from what the page keeps. */
export async function cloudDiscover(scene: Discovery): Promise<boolean> {
  const kept = await discoveries();
  if (kept.discovered(scene)) return false;
  kept.discover(scene);
  return true;
}

/** The Trials' scenes that would play on this device now (not discovered), in order. */
export async function cloudDiscoveriesDue(): Promise<string[]> {
  const kept = await discoveries();
  return (['key', 'ruins', 'chamber'] as const).filter((scene) => !kept.discovered(scene));
}

/** The save slot the scenes are read and seen in from now (`setSaveSlot` alone: the hero in play isn't built again,
 *  and nothing is saved meanwhile), and the one it was. */
export function cloudSceneSlot(slot: number): number {
  const was = saveSlot();
  setSaveSlot(slot);
  return was;
}

/** the lists of what's been seen once, slot 1's names (src/loot/slotData.ts `SEEN_LISTS`) */
const SEEN_NAMES = ['last-stand.biome-intros', 'last-stand.discovered'];
/** set once the device's lists were given to each slot (src/loot/slotData.ts `seenPerSlot`) */
const SEEN_PER_SLOT = 'last-stand.seen-per-slot.v1';

/** Storage keys read and put back as they were. */
function keptKeys(keys: string[]): () => void {
  const was = keys.map((key) => [key, localStorage.getItem(key)] as const);
  return () => {
    for (const [key, value] of was) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  };
}

/**
 * An update met by a device whose lists were one a device (before `seenPerSlot`): slot 2 holding a hero and no
 * lists of its own, the device's lists slot 1's. Whether slot 2 is given the device's lists (`given`), has none
 * (`none`: a commit that reads one list a device for every slot), or something else; everything put back after.
 */
export function cloudSeenGiven(): string {
  const slot2 = SEEN_NAMES.map((name) => saveKey(name, 2));
  const hero2 = saveKey(profileEntry('mage'), 2);
  const putBack = keptKeys([SEEN_PER_SLOT, ...slot2, hero2]);
  try {
    localStorage.removeItem(SEEN_PER_SLOT);
    for (const key of slot2) localStorage.removeItem(key);
    if (localStorage.getItem(hero2) === null)
      localStorage.setItem(hero2, localStorage.getItem(profileEntry('mage')) ?? '{}');
    const perSlot = (slotData as { seenPerSlot?: () => void }).seenPerSlot;
    perSlot?.();
    const given = slot2.map((key) => localStorage.getItem(key));
    if (given.every((list) => list === null)) return 'none';
    const device = SEEN_NAMES.map((name) => localStorage.getItem(name));
    return given.every((list, i) => list === device[i]) ? 'given' : `other: ${given.join(' ')}`;
  } finally {
    putBack();
  }
}

/** A curio `id` bought by slot 1's hero of `classId` and set out on `spot` as the slot's newest arrangement, saved
 *  as play saves it: from memory if he's the hero in play (his stored copy would be written over by his next save),
 *  else from his stored copy (the save slots' curios are any hero's: src/loot/decor.ts). */
export function cloudBuyCurio({ classId, id, spot }: { classId: string; id: DecorId; spot: SpotId }): void {
  const inPlay = G.profile.classId === classId;
  const stored = peekProfile(classId, 1);
  if (!inPlay && !stored) throw new Error(`lab: cloud: slot 1 has no ${classId} to buy ${id}`);
  const profile = inPlay ? G.profile : { ...structuredClone(stored!), classId };
  const shown = arrangementOf(G.profile);
  profile.decor = [...(profile.decor ?? []), id];
  shown.set(spot, id);
  keepArrangement(profile, shown);
  saveProfile(profile);
}

/** the stat the settings' stash filter hunts for */
const HUNTED = 'crit';

/** the pause menu's Music slider */
const musicSlider = (): HTMLInputElement =>
  document.querySelector<HTMLInputElement>('#opt-volume input[data-volume="music"]')!;

/** the pause menu's beta features: the castle's On and Off (none in a tree from before it) */
const castleSwitch = (side: 'on' | 'off'): HTMLElement | null =>
  document.querySelector(`#opt-beta-castle [data-g="${side}"]`);

/** The Music slider moved to `music` and let go, `HUNTED` chosen in the stash filter of the hero in play and the castle
 *  switched off (on till then in a dev build), each by its own control, as a player does with nothing of his hero's
 *  saved after them. */
export function cloudChangeSettings(music: number): void {
  const slider = musicSlider();
  slider.value = String(music);
  for (const kind of ['input', 'change']) slider.dispatchEvent(new Event(kind, { bubbles: true }));
  document.querySelector<HTMLElement>(`#stash-filter .sf-opt[data-stat="${HUNTED}"]`)!.click();
  castleSwitch('off')?.click();
}

/** The settings as a device plays them. */
interface SettingsPlayed {
  classId: string;
  /** the music's volume as heard, and its slider's place */
  music: number;
  slider: number;
  /** whether the stash of the hero in play greys out an item with no stats at all */
  filtered: boolean;
  /** whether the menu has the castle on, and whether the game does (null: no such switch) */
  castle: { on: boolean; plays: boolean } | null;
}

/** The settings as the device plays them now. */
export function cloudSettingsPlayed(): SettingsPlayed {
  const worn = Object.values(G.profile.equipped).find((item): item is Item => Boolean(item));
  if (!worn) throw new Error(`lab: cloud: the ${G.profile.classId} in play wears nothing to filter`);
  return {
    classId: G.profile.classId,
    music: volumeSettings().music,
    slider: Number(musicSlider().value),
    filtered: !matchesFilter({ ...worn, stats: {} }),
    castle: castleSwitch('on') && {
      on: castleSwitch('on')!.classList.contains('active'),
      plays: betaOn('castle'),
    },
  };
}

/** the most frames the house is given to open */
const HOUSE_FRAMES = 600;

/** Whether the hero stands in his house (read again each time: a frame changes it). */
const inHouse = (): boolean => G.arena.room === 'home';

/** The hero in his house, as its door takes him in (none of the village's walk: `enterRoom` itself). */
export async function cloudIntoHouse(): Promise<void> {
  if (inHouse()) return;
  enterRoom('home');
  for (let frame = 0; frame < HOUSE_FRAMES && !inHouse(); frame++) await parkedFrame();
  if (!inHouse()) throw new Error('lab: cloud: the house never opened');
  await cloudFrames(SETTLE_FRAMES);
}

/** The curios the house shows (`id@spot`, sorted), where he stands in it; throws outside it. */
export function cloudHouseCurios(): string[] {
  if (G.arena.room !== 'home')
    throw new Error(`lab: cloud: the house's curios read in ${G.arena.room ?? 'the village'}`);
  return homeDecor()
    .filter(piece => piece.shown)
    .map(piece => `${piece.id}@${piece.spot}`)
    .sort();
}

/** The save slots screen closed, as its Back closes it: the lobby as the player plays it. */
export function cloudCloseSaves(): void {
  openSaves(false);
}

/** The curios slot 1's hero of `classId` keeps as stored (his `decor`). */
export function cloudStoredCurios(classId: string): string[] {
  return [...(peekProfile(classId, 1)?.decor ?? [])].sort();
}

/** A sync from the page (the bar's Sync now needs the save slots screen, which the house hasn't), its state after. */
export async function cloudSync(): Promise<CloudState> {
  await cloud.syncNow();
  await cloudFrames();
  return cloudState();
}

/** A sync whose start is drawn too, as a player sees it ("Syncing..."): whether it was. */
export async function cloudSyncSeen(): Promise<boolean> {
  const synced = cloud.syncNow();
  await cloudFrames();
  const seen = document.querySelector('#saves .sc-state')!.textContent!.includes('Syncing');
  await synced;
  await cloudFrames();
  return seen;
}

/** the lab's clock as the page's scripts have it (tools/lab/node/browser.mjs `labClock`): its parked frames */
interface ParkedClock { t: number; frame: number; queue: FrameRequestCallback[] }

/** most frames a warm-up is given before it counts as stuck */
const WARM_FRAMES = 20_000;
/** the frames run at least, for an act a warm-up held to go ahead once it's over (`whenWarm`, in a promise's turn) */
const SETTLE_FRAMES = 60;

/**
 * The lobby's frames run until nothing pressed waits for a warm-up (src/game/warm.ts `isReadying`: the fight's
 * loading bar gone, what it held done), as a cold boot's lobby warms what's asked for a step a frame; the page's own
 * tasks (its workers' answers) let in between. A returning player's game warms the other heroes only once something
 * asks for them, so waiting for every need to be warm would wait for ever where nothing does. Returns the frames run.
 */
export async function cloudWarmUp(): Promise<number> {
  for (let frame = 0; frame < WARM_FRAMES; frame++) {
    if (frame >= SETTLE_FRAMES && !isReadying()) return frame;
    await parkedFrame();
  }
  throw new Error(`lab: cloud: "${readyingLabel()}" still waited after ${WARM_FRAMES} frames`);
}

/** One of the game's parked frames run, and the page's own tasks let in after it. */
async function parkedFrame(): Promise<void> {
  const clock = (window as unknown as { __labClock: ParkedClock }).__labClock;
  clock.t += clock.frame;
  for (const callback of clock.queue.splice(0)) callback(clock.t);
  await new Promise((resolve) => setTimeout(resolve, 0));
}

/** the frames the UI kit is given to draw what changed before its boxes are read (src/ui/kit: two or three) */
const KIT_FRAMES = 3;

/** `count` of the game's parked frames run: what a click changed drawn by the UI kit. */
export async function cloudFrames(count = KIT_FRAMES): Promise<void> {
  for (let frame = 0; frame < count; frame++) await parkedFrame();
}

/** the most frames a screen is given to be made (its words painted, a rewrite held till they are) */
const MAKING_MOST = 40;

/**
 * The game's frames run until the screen is drawn as it stands: a dialog that says something new shows what it said
 * before till its new words are painted (`treesHolding` in src/ui/kit/sheet.ts). Read three frames after, B's
 * Overwrite button was still where the dialog before had it, 54 px under where it went, and the click missed it.
 */
async function screenMade(): Promise<void> {
  await cloudFrames();
  for (let frame = 0; frame < MAKING_MOST && screenMaking(); frame++) await parkedFrame();
  await cloudFrames();
}

/** What `cloudBox` is asked for: the first element `selector` names, or the first of them whose words are `text`. */
export interface Wanted { selector: string; text?: string }

/** A box as plain numbers, css px (a DOMRect doesn't cross to Node). */
export interface PlainBox { left: number; top: number; right: number; bottom: number; width: number; height: number }

/**
 * The box of the element `wanted` names where it's drawn, after the UI kit's frames: the save slots and their
 * dialogs are the engine's (src/ui/savesSheet.ts, cloudSheet.ts), their page elements out of sight, so the node side
 * clicks and taps there. Throws if it shows nothing.
 */
export async function cloudBox(wanted: Wanted): Promise<PlainBox> {
  await screenMade();
  const element = [...document.querySelectorAll(wanted.selector)]
    .find((each) => wanted.text === undefined || each.textContent?.trim() === wanted.text);
  if (!element) throw new Error(`lab: cloud: nothing on the page is ${describeWanted(wanted)}`);
  const box = boxOf(element);
  if (box.width < 1 || box.height < 1) throw new Error(`lab: cloud: ${describeWanted(wanted)} isn't drawn`);
  return { left: box.left, top: box.top, right: box.right, bottom: box.bottom, width: box.width, height: box.height };
}

/** `wanted` in a report's words. */
const describeWanted = (wanted: Wanted): string =>
  (wanted.text === undefined ? wanted.selector : `${wanted.selector} "${wanted.text}"`);

/** Whether the lobby's fight loading bar says it readies something pressed (a slot's hero waiting for his programs). */
export const cloudReadying = (): string => (isReadying() ? readyingLabel() : '');

/** The next load of this tab keeps its storage (the lab's pages clear it as they start, `freshStorage`): the device
 *  opened again as a player opens the game again. */
export function cloudKeepStorage(): void {
  sessionStorage.setItem('lab.keepStorage', '1');
}

/** What the device shows of the cloud: its state, the dialog's, and the game's mode (a download waits for the
 *  lobby). */
export interface CloudState {
  status: string;
  message: string;
  accountId: string;
  lastSync: number;
  linked: boolean;
  identity: ReturnType<typeof cloud.cloudIdentity>;
  pending: number;
  token: string;
  dialog: { open: boolean; title: string; text: string; buttons: string[]; lit: string[]; hoverLit: boolean };
  savesOpen: boolean;
  /** the bar's Account dropdown is open */
  menuOpen: boolean;
  mode: string;
  /** the cloud's trouble card in the lobby (src/ui/cloudToast.ts; none on a commit without it) */
  toast: { shown: boolean; text: string; whole: boolean };
}

/** Snapshot the device’s cloud save state. */
export function cloudState(): CloudState {
  const shown = cloud.cloudStatus();
  const box = document.getElementById('cloud-dialog')!;
  const buttons = [...box.querySelectorAll<HTMLElement>('.dc-buttons button')].map(textOf);
  return {
    ...shown,
    linked: cloud.linked(),
    identity: cloud.cloudIdentity(),
    pending: cloud.pendingConflicts().length,
    token: keptToken(),
    dialog: {
      open: !box.classList.contains('hidden'),
      title: box.querySelector('.sm-title')?.textContent ?? '',
      text: (box.querySelector('.cd-body') as HTMLElement | null)?.innerText ?? '',
      buttons,
      lit: [...box.querySelectorAll<HTMLElement>('.cd-side.cd-lit')].map((el) => el.dataset.keep ?? ''),
      hoverLit: box.querySelector('.dc-buttons button[data-keep]') !== null,
    },
    savesOpen: !document.getElementById('saves')!.classList.contains('hidden'),
    menuOpen: document.querySelector('#saves .sc-more[open]') !== null,
    mode: G.mode,
    toast: toastNow(),
  };
}

/** The cloud's trouble card as drawn: shown, its words, and whether it stands whole, its buttons inside it. */
function toastNow(): CloudState['toast'] {
  const card = document.getElementById('cloud-toast');
  if (!card || card.classList.contains('hidden')) return { shown: false, text: '', whole: true };
  const fault = cardFault(card);
  return { shown: fault !== 'not drawn', text: card.querySelector('.ct-text')?.textContent ?? '', whole: !fault };
}

const textOf = (element: Element): string => element.textContent ?? '';

/** the session's token the device keeps (src/loot/cloud.ts's `last-stand.cloud.v1`), '' while signed out */
function keptToken(): string {
  try {
    const kept = JSON.parse(localStorage.getItem('last-stand.cloud.v1') ?? 'null') as { token?: string } | null;
    return kept?.token ?? '';
  } catch {
    return '';
  }
}

/** A sign-in code made by this device's session, as Sign in elsewhere makes it (that button shows on production
 *  alone, `onProduction` in src/ui/cloudSaves.ts, and the lab's page is localhost). */
export async function cloudMakeCode(): Promise<string> {
  const { code } = await cloud.makeLinkCode();
  return code;
}

/** the parts of the screen a box of the bar or the dialog may not lie over, beside its own siblings */
const BAR_NEIGHBOURS = ['#saves .sv-back', '#saves .sv-title', '#saves .sv-panes'];

/** A shown element's box where it's drawn (the engine draws the save slots: `boxOf`), or null if it shows nothing. */
function shownBoxOf(element: Element): DOMRect | null {
  const box = boxOf(element);
  if (box.width < 1 || box.height < 1) return null;
  if (!seenOf(element)) return null;
  return box;
}

const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** How far a box lies past the window's edges, css px (0: within it). */
function pastWindow(box: DOMRect): number {
  return Math.max(0, -box.left, -box.top, box.right - innerWidth, box.bottom - innerHeight);
}

/** A short name for an element in a report. */
function nameOf(element: Element): string {
  const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
  const kind = element.className ? `.${String(element.className).split(' ').filter(Boolean).join('.')}` : '';
  return `${element.tagName.toLowerCase()}${kind}${text ? ` "${text}"` : ''}`;
}

/** Each of `elements` within the window and over none of the others: the problems found. */
function fitOf(where: string, elements: Element[]): string[] {
  const problems: string[] = [];
  const shown = elements.map((element) => ({ element, box: shownBoxOf(element) }))
    .filter((entry): entry is { element: Element; box: DOMRect } => entry.box !== null);
  for (const { element, box } of shown) {
    const past = pastWindow(box);
    if (past > 0.5) problems.push(`${where}: ${nameOf(element)} reaches ${past.toFixed(0)} px past the window`);
  }
  for (let i = 0; i < shown.length; i++) {
    for (let j = i + 1; j < shown.length; j++) {
      if (!overlap(shown[i].box, shown[j].box)) continue;
      problems.push(`${where}: ${nameOf(shown[i].element)} lies over ${nameOf(shown[j].element)}`);
    }
  }
  return problems;
}

/** the most frames waited for the save slots screen's boxes to settle before they're judged */
const SETTLE_MOST = 20;

/** Every box of the save slots screen's bar and the cloud's dialog where it's drawn, as one line of numbers. */
function drawnBoxesNow(): string {
  const elements = [
    ...document.querySelectorAll('#saves .sv-cloud *, #cloud-dialog .modal-box *, #save-delete .modal-box *'),
  ];
  return elements.map(element => placeText(boxOf(element))).join(' ');
}

/** A box's place and size to a tenth of a px. */
function placeText(box: DOMRect): string {
  return [box.left, box.top, box.width, box.height].map((value) => value.toFixed(1)).join(',');
}

/**
 * The kit's frames run until the bar's and the dialog's boxes are drawn the same two frames running: the bar is
 * written again as the sync's state changes, and a box read a fixed three frames after was at times read as the kit
 * laid it out afresh, the bar's icon, state and actions over each other on a screen whose picture showed them apart
 * (a different screen each run, none of them the one changed).
 */
async function settledFrames(): Promise<void> {
  await screenMade();
  let before = drawnBoxesNow();
  for (let frame = 0; frame < SETTLE_MOST; frame++) {
    await cloudFrames(1);
    const now = drawnBoxesNow();
    if (now === before) return;
    before = now;
  }
}

/** The saves moving between the slots now (src/ui/saves.ts `glide`): each pane's own move and the cloud mark's, a
 *  falling pane's too (a stylesheet's transitions, a button's under the mouse, are none). */
const paneMoves = (): Animation[] =>
  [...document.querySelectorAll('#saves .sv-pane, #saves .sv-cloud-mark')]
    .flatMap(pane => pane.getAnimations())
    .filter(move => !(move instanceof CSSTransition) && move.playState !== 'finished');

/** how long the panes are given to set off after what moves them (a sync comes between), ms */
const SET_OFF_MS = 15_000;
/** how near a slot's place a pane sets off from it, as a share of the window's width */
const NEAR = 0.03;

/** Where each slot's pane stands, css px from the left, once the screen is drawn whole (a pane drawn again since the
 *  last frame has no place yet). */
export async function cloudPlaces(): Promise<number[]> {
  await settledFrames();
  return [1, 2, 3].map((slot) => boxOf(document.querySelector(`#saves .sv-pane[data-slot="${slot}"]`)!).left);
}

/** The slots' moves, caught as they set off and held at their start: which slot's place each pane comes from
 *  (`2 from 1`; `places`: `cloudPlaces` before), none where no pane moves in `SET_OFF_MS`. Each pane is read where it's
 *  drawn. */
export async function cloudMovesHeld(places: number[]): Promise<string[]> {
  for (let waited = 0; waited < SET_OFF_MS && !paneMoves().length; waited += 5)
    await new Promise(done => {
      setTimeout(done, 5);
    });
  await cloudMoveTo(0);
  return [1, 2, 3].flatMap((slot) => {
    const pane = document.querySelector(`#saves .sv-pane[data-slot="${slot}"]`)!;
    if (!pane.getAnimations().some((move) => paneMoves().includes(move))) return [];
    const left = boxOf(pane).left;
    const off = places.map((place) => Math.abs(place - left));
    const from = off.indexOf(Math.min(...off));
    // (a pane's width gives with what it holds: its place moves a few px as the slots are drawn again)
    return [off[from] < innerWidth * NEAR ? `${slot} from ${from + 1}` : `${slot} from ${left.toFixed(0)} px`];
  });
}

/** The held moves put `ms` in, and drawn. (Slowed to all but nothing, not paused: the kit follows a running move alone,
 *  `animatedNow` in src/ui/kit/sheetParts.ts.) */
export async function cloudMoveTo(ms: number): Promise<void> {
  for (const move of paneMoves()) {
    move.playbackRate = 1e-4;
    move.currentTime = ms;
  }
  await cloudFrames();
}

/** The held moves let end. */
export function cloudMovesEnd(): void {
  for (const move of paneMoves()) {
    move.playbackRate = 1;
    move.finish();
  }
}

/** How many boxes lifted over the save slots screen are drawn (its dropdown's menu, open): each stands beside the
 *  screen's own panel, in the room both share. */
export async function cloudMenusDrawn(): Promise<number> {
  await settledFrames();
  const screen = drawnFor(document.querySelector('#saves')!)!;
  const beside = screen.parent!.inside.filter((panel) => panel !== screen);
  return beside.flatMap((panel) => panel.inside).filter((panel) => panel.seen).length;
}

/** The offer of a second way into the account opened (production alone
 * makes it, src/ui/cloudSaves.ts `offerBackup`). */
export const cloudBackupOffer = (): void => dialogBackup();

/** The bar and, if open, the dialog held to the window: each part within it and over no other. */
export async function cloudFit(): Promise<{ lines: string[]; problems: string[] }> {
  await settledFrames();
  const bar = document.querySelector('#saves .sv-cloud')!;
  const row = [...bar.querySelectorAll('.sc-row > *')];
  const neighbours = BAR_NEIGHBOURS.flatMap((selector) => [...document.querySelectorAll(selector)]);
  const problems = [...fitOf('the bar', row), ...fitOf('the bar among the screen', [bar, ...neighbours])];
  const box = document.getElementById('cloud-dialog')!;
  const lines = [`bar ${boxText(bar)}`];
  const menu = document.querySelector('#saves .sc-more[open] .sc-menu');
  if (menu) {
    problems.push(...fitOf('the Account menu', [menu]), ...fitOf('the Account menu\'s buttons', [...menu.children]));
    lines.push(`Account menu ${boxText(menu)}`);
  }
  if (!box.classList.contains('hidden')) {
    const panel = box.querySelector('.modal-box')!;
    const parts = [...panel.children];
    const inner = [...panel.querySelectorAll('.dc-buttons button, .cd-slot, .cd-side, .cd-code')];
    const buttons = [...panel.querySelectorAll('.dc-buttons button')];
    problems.push(...fitOf('the dialog', [panel]), ...fitOf('the dialog\'s parts', parts));
    problems.push(...fitOf('the dialog\'s controls', inner), ...fitOf('the dialog\'s buttons', buttons));
    lines.push(`dialog ${boxText(panel)}`);
  }
  const erasing = document.getElementById('save-delete')!;
  if (!erasing.classList.contains('hidden')) {
    const panel = erasing.querySelector('.modal-box')!;
    const parts = [...panel.querySelectorAll('.sm-title, .sd-what, #sd-input, .dc-buttons')];
    problems.push(...fitOf('the delete', [panel]), ...fitOf('the delete\'s parts', parts));
    lines.push(`delete ${boxText(panel)}`);
  }
  return { lines, problems };
}

/** A box as a share of the window: where it starts and how large it is, in %. */
function boxText(element: Element): string {
  const box = boxOf(element);
  const share = (value: number, of: number): string => `${Math.round((value / of) * 100)}%`;
  return `at ${share(box.left, innerWidth)},${share(box.top, innerHeight)} `
    + `${share(box.width, innerWidth)}x${share(box.height, innerHeight)}`;
}
