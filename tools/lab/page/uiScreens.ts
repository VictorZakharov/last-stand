// tools/lab ui's states of the screens that had none (#1296; `npm run check:kit` holds every screen in
// src/ui/screens/ to a state named after it): the artifact found, the curios' placement menu, a display spot's
// card, a curio's buy card, the ale's buttons, Game in progress, Odo's trade and the trade between two players.
// Each is opened as its module or its village object opens it, over the village or in the house it belongs to, with
// what it shows planted on the hero's profile for as long as it's up (gear to pay with, curios owned, a partner who
// is this game's own hero: the lab's page is alone), and put back as it closes. Each is held the same way: shown,
// its box within the window, each of its controls within the window and the element at its own middle. Its canary
// stands the box a window's height down, which must read as leaving the window. What each screen does is its own
// command's to hold (`lab merchant`, `lab decor`, `lab tavern`, `lab quest`, `lab coop`): these are its fit at every
// screen size, and `page paints` reading it whenever `lab ui` runs.
import { G } from '../../../src/state';
import { Vec3 } from '../../../src/engine/api/index.ts';
import { groundHeight } from '../../../src/world/ground';
import { DECOR, DECOR_IDS, displaySpotObjects, type DecorId } from '../../../src/data/decor';
import { makeItem } from '../../../src/loot/items';
import { RARITIES } from '../../../src/data/items';
import { villageObject, villageReport } from '../../../src/game/village';
import { holdShopClock, shopShows, stockShop } from '../../../src/game/decorShop';
import { shopDecor } from '../../../src/world/shopDecor';
import { drinkChoice } from '../../../src/game/drinkChoice';
import { aleBoost } from '../../../src/game/aleBoost';
import { fairTrainingOpts } from '../../../src/types';
import { answerTrade, cancelTrade, setTradeNet, tradeHeard, toggleOffer } from '../../../src/net/trade';
import { closeArtifact, openArtifact } from '../../../src/ui/screens/artifact/artifact';
import { showCurioCard } from '../../../src/ui/screens/decor/decor';
import { showInProgress } from '../../../src/ui/screens/inProgress/inProgress';
import { showMerchant } from '../../../src/ui/screens/merchant/merchant';
import { session } from '../../../src/net/session';
import { boxOf, elementUnder, kitDrawsItself, seenOf } from './lab';
import { plantLayout } from './kitPlant';
import { goInto, goOut, SETTLE, standAt } from './decorStand';
import type { Frame, Lab } from './lab';
import type { Found, Planted } from './uiKit';
import type { Item } from '../../../src/types';
import type { RoomId } from '../../../src/data/houses';

/** A screen as a state holds it: the element whose `hidden` class shows it, its box, and its controls. */
export interface ScreenShown {
  /** what the screen is, for the report ("the trade window") */
  named: string;
  /** the element hidden while it's away */
  root: string;
  /** the box that must stand within the window */
  box: string;
  /** its controls: each one shown must be within the window, the element at its own middle */
  controls: string;
  /** the fewest controls it shows */
  least: number;
  /** what else it shows, each within the window */
  also?: string[];
}

/** the canary's problem, and what it plants */
export const SCREEN_CANARY: Planted = { name: 'leaves the window', what: 'the box a window\'s height down' };
/** frames the kit takes to follow a change of the page's, and the most a screen may take to show */
const KIT_FRAMES = 4;
const SHOWN_FRAMES = 60;
/** how far a box may stand past the window (css px) */
const SLACK = 1;
/** the hero's gear planted to pay and to offer with: how many pieces, and the level they're made at */
const GEAR = 12;
const GEAR_LEVEL = 6;
/** the curios planted as owned in the hero's house */
const OWNED = 6;
/** the shop's clock held for the buy card (a day of its own, as `lab decor` holds one) */
const SHOP_DAY = 20400 * 24 * 60 * 60 * 1000 + 9 * 60 * 60 * 1000;
/** how far on each opening holds the shop's clock past the last (ms): the same day and stock, a time of its own */
const OPENED_APART = 60_000;
/** the openings of the shop held so far this run */
let shopOpenings = 0;

/**
 * The shop's clock for an opening, a minute past the last: a delivery is announced once for its time, so a
 * state ordering what an earlier one did at the same moment heard no notice (`furnitureDirections` after
 * `furniture`: `announced` in src/ui/screens/merchant/delivery.ts).
 */
function shopOpened(): number {
  shopOpenings += 1;
  return SHOP_DAY + shopOpenings * OPENED_APART;
}
/** the trade's partner's peer id, and the trade's */
const PARTNER = 'lab-partner';
const TRADE_ID = 'lab-partner:1';

/** Whether `r` shows something and stands within the window. */
function within(r: DOMRect): boolean {
  return r.width > 0 && r.left >= -SLACK && r.top >= -SLACK && r.right <= innerWidth + SLACK
    && r.bottom <= innerHeight + SLACK;
}

/** A box's corners for a report. */
function corners(r: DOMRect): string {
  return `${r.left.toFixed(0)},${r.top.toFixed(0)} to ${r.right.toFixed(0)},${r.bottom.toFixed(0)}`;
}

/** A control named for a report: its words, or its label. */
function controlName(control: Element): string {
  const words = control.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  return words || control.getAttribute('aria-label') || control.id || control.className;
}

/** Whether `control` is drawn: not hidden by a class, and where the kit draws the screen, in a panel of its own
 *  that can be seen (a view put away is faded out where it lies, its buttons still laid out: the buy card's list's
 *  Done under the card's Buy). */
export function drawn(control: Element): boolean {
  if (control.closest('.hidden')) return false;
  if (!control.closest('.kit-mirror')) return true;
  return kitDrawsItself(control) && seenOf(control);
}

/** Why the controls of a screen don't count as drawn, each reason with how many it holds back. */
function whyUndrawn(controls: readonly Element[]): string {
  if (!controls.length) return 'none in the page';
  const reasons = new Map<string, number>();
  for (const control of controls.filter((each) => !drawn(each))) {
    const reason = control.closest('.hidden') ? 'hidden'
      : !kitDrawsItself(control) ? 'not drawn by the kit yet' : 'faded out';
    reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  }
  const said = [...reasons].map(([reason, count]) => `${count} ${reason}`).join(', ');
  return `of ${controls.length} in the page, ${said || 'none undrawn'}`;
}

/** The screen as drawn: a line for the report and what's wrong with it. */
function laidOut(state: string, screen: ScreenShown): Found {
  const problems: string[] = [];
  const root = document.querySelector(screen.root);
  const box = root && !root.classList.contains('hidden') ? document.querySelector(screen.box) : null;
  const at = box ? boxOf(box) : null;
  if (!at || at.width < 1) {
    return { lines: [`  ${screen.named}: not shown`], problems: [`${state}: ${screen.named} isn't shown`] };
  }
  if (!within(at)) problems.push(`${state}: ${screen.named} ${SCREEN_CANARY.name} (${corners(at)})`);
  const controls = [...document.querySelectorAll<HTMLElement>(screen.controls)]
    .filter(drawn)
    .map((control) => ({ control, box: boxOf(control) }))
    .filter((shown) => shown.box.width >= 1);
  for (const { control, box: r } of controls) {
    const name = controlName(control);
    const under = elementUnder(r.left + r.width / 2, r.top + r.height / 2);
    if (!within(r)) problems.push(`${state}: "${name}" stands outside the window (${corners(r)})`);
    else if (under !== control && !control.contains(under)) {
      problems.push(`${state}: "${name}" isn't the element at its middle`);
    }
  }
  if (controls.length < screen.least) {
    problems.push(`${state}: ${controls.length} of ${screen.named}'s controls shown (${screen.least} at least; `
      + `${whyUndrawn([...document.querySelectorAll(screen.controls)])})`);
  }
  for (const selector of screen.also ?? []) {
    const element = document.querySelector(selector);
    const r = element && !element.closest('.hidden') ? boxOf(element) : null;
    if (!r || !within(r)) problems.push(`${state}: ${selector} isn't shown within the window`);
  }
  const size = `${at.width.toFixed(0)}x${at.height.toFixed(0)} css px at ${at.left.toFixed(0)},${at.top.toFixed(0)}`;
  return { lines: [`  ${screen.named} ${size}, ${controls.length} controls`], problems };
}

/** The screen checked; with the canary, again with its box a window's height down, which must be found. */
export async function screenShown(state: string, screen: ScreenShown, canary: boolean, lab: Lab): Promise<Found> {
  const found = laidOut(state, screen);
  const box = document.querySelector<HTMLElement>(screen.box);
  if (!canary || !box) return found;
  const putBack = await plantLayout(lab, box, { down: innerHeight });
  const planted = laidOut(state, screen);
  await putBack();
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

/** Frames on till `screen` shows, and for the kit to lay it out. */
async function untilShown(lab: Lab, screen: ScreenShown): Promise<void> {
  const shown = (): boolean => !(document.querySelector(screen.root)?.classList.contains('hidden') ?? true);
  await lab.until(shown, SHOWN_FRAMES, `${screen.named} never showed`);
  await lab.step(KIT_FRAMES);
}

/** what a state planted on the hero and his profile, put back as it closes */
let putBack: (() => void) | null = null;

/** The hero's inventory and curios as they are, kept for `restore`; what was kept before is put back first. */
function keepProfile(): void {
  restore();
  const profile = G.profile;
  const { inventory, decor } = profile;
  putBack = () => {
    profile.inventory = inventory;
    profile.decor = decor;
  };
}

/** What `keepProfile` kept, put back. */
function restore(): void {
  putBack?.();
  putBack = null;
}

/** Gear of the hero's class, a piece of every rarity in turn, the same every run of a state. */
function gear(): Item[] {
  return Array.from({ length: GEAR }, (_, at) => ({
    ...makeItem({ rarity: RARITIES[at % RARITIES.length].id, ilvl: GEAR_LEVEL, cls: G.player.cls }),
    id: `lab-gear-${at}`,
  }));
}

/** where the hero stood in the village before a state took him into a house */
let stoodAt: { x: number; z: number; facing: number } | null = null;

/** Into house `room`, where he stood kept for `backOutside`. */
export async function intoHouse(lab: Lab, room: RoomId): Promise<void> {
  stoodAt ??= { x: G.player.pos.x, z: G.player.pos.z, facing: G.player.facing };
  await goInto(lab, room);
}

/** Out of the house into the village, back where he stood. */
export async function backOutside(lab: Lab): Promise<void> {
  if (G.arena.room) await goOut(lab);
  if (stoodAt) await standAt(lab, stoodAt.x, stoodAt.z, stoodAt.facing);
  stoodAt = null;
}

/** how many frames an object stood at may take to come near */
const NEAR_FRAMES = 10;
/** how high over its floor an object used is pointed at (m) */
const AIM_UP = 0.9;

/** The hero stood at the village object `id`'s stand in the room he's in, turned to it, and E pressed. */
async function useObject(lab: Lab, id: string): Promise<void> {
  const object = villageObject(id);
  if (!object) throw new Error(`lab: ui: no village object "${id}"`);
  const [x, z] = object.stand;
  await standAt(lab, x, z, Math.atan2(object.at[0] - x, object.at[1] - z), undefined, object.floor ?? 0);
  // (the mouse on the object itself: the lab's rests on a point of its own, and at the Homestead's lectern it lay on a
  // seat behind it, lit, which takes E before any object (`Sitting.takesKey`): its book never opened, and every
  // curios and Arrange state failed so on main. Then a frame for what's near him to be found)
  const [atX, atZ] = object.at;
  const on = (): Frame => ({ aim: new Vec3(atX, groundHeight(atX, atZ) + AIM_UP, atZ) });
  await lab.until(() => villageReport().near !== null, NEAR_FRAMES, `${id} never came near`, on);
  await lab.step(1, () => ({ ...on(), keys: ['e'] }));
}

/** Escape, which a dialog takes first (ui/dialogs.ts), and the frames for it to go. */
async function escape(lab: Lab): Promise<void> {
  await lab.step(1, () => ({ keys: ['escape'] }));
  await lab.step(KIT_FRAMES);
}

/** the artifact found: Hollis's circlet's card */
export const ARTIFACT: ScreenShown = {
  named: 'the artifact\'s card', root: '#artifact', box: '#artifact .af-box', controls: '#artifact .af-ok', least: 1,
};

/** The artifact's card as the hunt's hand-in opens it. */
export async function openArtifactState(lab: Lab): Promise<void> {
  openArtifact();
  await untilShown(lab, ARTIFACT);
}

/** The card put away. */
export function closeArtifactState(): void { closeArtifact(); }

/** Game in progress: a party's run met by a player joining */
export const IN_PROGRESS: ScreenShown = {
  named: 'Game in progress', root: '#in-progress', box: '#in-progress .ip-box', controls: '#in-progress .btn', least: 2,
};

/** the room's status before the state said it was joined */
let statusWas: typeof session.status | null = null;

/** Game in progress as a joiner is shown it: the party fighting wave 12 of the Thornwood. The popup goes by itself
 *  out of a room, so the page is said to be in one while it shows (as `uiCoopRoom.ts` says it for the room's list). */
export async function openInProgressState(lab: Lab): Promise<void> {
  statusWas = session.status;
  session.status = 'joined';
  const run = { biome: 'forest', wave: 12, seed: 1, training: false, topts: fairTrainingOpts(), fs: '' } as const;
  showInProgress(run, () => undefined);
  await untilShown(lab, IN_PROGRESS);
}

/** Stay in the village, with no run left to offer (so no Spectate button stays under the room's badge), and the
 *  room's status as it was. */
export async function closeInProgressState(lab: Lab): Promise<void> {
  showInProgress(null, () => undefined);
  document.querySelector<HTMLElement>('#in-progress .ip-stay')!.click();
  if (statusWas) session.status = statusWas;
  statusWas = null;
  await lab.step(KIT_FRAMES);
}

/** the ale's buttons at the screen's foot, and the line saying its boost waits */
export const DRINK: ScreenShown = {
  named: 'the ale\'s buttons', root: '#drink-choice', box: '#drink-choice', controls: '#drink-choice .dc-btn', least: 2,
  also: ['#ale-fortified'],
};

/** whether the ale's boost waited before the state said it did */
let boostWaited: boolean | null = null;

/**
 * The tavern's choice held offered, or let go: the tavern writes it every frame (no mug in his hand: not offered),
 * so while it's held its writes are refused, as a canary of a style the game writes each frame refuses the write.
 * Taking a mug as a player does is `lab tavern`'s (an ale asked for, poured, served and taken: some 20 s of the game).
 */
function holdChoiceOffered(held: boolean): void {
  const shown: PropertyDescriptor = held ? { get: () => true, set: () => undefined }
    : { value: false, writable: true };
  Object.defineProperty(drinkChoice, 'shown', { configurable: true, enumerable: true, ...shown });
}

/** The ale's choice offered as the tavern offers it to a hero holding a mug, and its boost waiting for his run. */
export async function openDrinkState(lab: Lab): Promise<void> {
  boostWaited = aleBoost.waiting;
  aleBoost.waiting = true;
  holdChoiceOffered(true);
  await untilShown(lab, DRINK);
}

/** The choice the tavern's again, the boost as it was. */
export async function closeDrinkState(lab: Lab): Promise<void> {
  holdChoiceOffered(false);
  aleBoost.waiting = boostWaited ?? false;
  boostWaited = null;
  await lab.step(KIT_FRAMES);
}

/** Odo's trade */
export const MERCHANT: ScreenShown = {
  named: 'Odo\'s trade', root: '#merchant', box: '#merchant .mc-box', controls: '#merchant .btn', least: 2,
};

/** Odo's trade over the village, the hero's inventory gear he can offer. */
export async function openMerchantState(lab: Lab): Promise<void> {
  keepProfile();
  G.profile.inventory = gear();
  showMerchant(true);
  await untilShown(lab, MERCHANT);
}

/** His trade put away, the inventory as it was. */
export async function closeMerchantState(lab: Lab): Promise<void> {
  showMerchant(false);
  restore();
  await lab.step(KIT_FRAMES);
}

/** The small box at the east stand, inspected before going to the counter. */
export const DECOR_LOOK: ScreenShown = {
  named: 'the curio close-up', root: '#decor-look', box: '.dl-box', controls: '.dl-box .btn', least: 6,
  also: ['#dl-name', '#dl-story', '.dl-price'],
};

/** Inspect a small curio by E, keeping the shop clock still while the camera moves. */
export async function openDecorLook(lab: Lab): Promise<void> {
  keepProfile();
  holdShopClock(shopOpened());
  await intoHouse(lab, 'merchant');
  shopDecor()!.show(1, 'snuffBox');
  await useObject(lab, 'shopDecor1');
  await untilShown(lab, DECOR_LOOK);
  await lab.step(60);
}

/** a curio's buy card */
export const DECOR_BUY: ScreenShown = {
  named: 'the curio\'s buy card', root: '#decor-buy', box: '#decor-buy .db-box', controls: '#decor-buy .btn', least: 2,
};

/** In Odo's shop on a day of its own, the first curio on his stands shown to buy, gear to pay with in the inventory. */
export async function openDecorState(lab: Lab): Promise<void> {
  keepProfile();
  G.profile.inventory = gear();
  holdShopClock(shopOpened());
  await intoHouse(lab, 'merchant');
  stockShop();
  const spot = shopShows().findIndex((id) => id !== null);
  if (spot < 0) throw new Error('lab: ui: Odo\'s stands show no curio');
  showCurioCard(spot);
  await untilShown(lab, DECOR_BUY);
}

/** The card put away, the shop's clock let go, the hero back in the village. */
export async function closeDecorState(lab: Lab): Promise<void> {
  const paused = G.paused;
  await escape(lab);
  // (with nothing over the game, Escape opens the pause menu: a part that ends in the Homestead with nothing open
  // left every state after it run paused, and the dove stood still in `furnitureGarden` after `furniturePieces`)
  if (G.paused && !paused) await escape(lab);
  holdShopClock(null);
  restore();
  await backOutside(lab);
}

/** the curios' placement menu */
export const CURIOS: ScreenShown = {
  named: 'the curios menu', root: '#curios', box: '#curios .cu-box',
  controls: '#curios .cu-auto, #curios .cu-store, #curios .cu-close', least: 2,
};

/** The curios a state plants as owned: the first of the list that anyone can buy. */
function owned(): DecorId[] {
  return DECOR_IDS.filter((id) => !DECOR[id].special).slice(0, OWNED);
}

/** In the hero's house with `OWNED` curios his, the curios lectern used. */
export async function openCuriosState(lab: Lab, empty = false, book?: () => Promise<void>): Promise<void> {
  keepProfile();
  G.profile.decor = empty ? [] : owned();
  await intoHouse(lab, 'home');
  await useObject(lab, 'homeCurios');
  if (book) await book();
  await lab.clickOn(document.querySelector('#homeBook [data-page=curios]')!);
  await untilShown(lab, CURIOS);
}

/** The menu put away, his curios as they were, the hero back in the village. */
export async function closeCuriosState(lab: Lab): Promise<void> {
  await escape(lab);
  restore();
  await backOutside(lab);
}

/** a display spot's card */
export const CURIO_SPOT: ScreenShown = {
  named: 'the display spot\'s card', root: '#curio-spot', box: '#curio-spot .cs-box', controls: '#curio-spot .btn',
  least: 2,
};

/** In the hero's house with `OWNED` curios his, its first display spot used. */
export async function openCurioSpotState(lab: Lab): Promise<void> {
  keepProfile();
  G.profile.decor = owned();
  await intoHouse(lab, 'home');
  await useObject(lab, displaySpotObjects()[0].id);
  await untilShown(lab, CURIO_SPOT);
  // (the camera's flight to the spot)
  await lab.step(SETTLE);
}

/** The card put away (the camera back on the hero), his curios as they were, the hero back in the village. */
export async function closeCurioSpotState(lab: Lab): Promise<void> {
  await escape(lab);
  await lab.step(SETTLE);
  restore();
  await backOutside(lab);
}

/** the trade window between two players */
export const TRADE: ScreenShown = {
  named: 'the trade window', root: '#trade', box: '#trade .modal-box', controls: '#trade-accept, #trade-cancel',
  least: 2,
};

/** frames the last word of a trade may stay at the screen's top (5 s of the page's clock, and some) */
const NOTE_FRAMES = 420;

/**
 * A trade open with a partner who is this game's own hero, over a link that sends nowhere: asked by him and
 * answered yes, three pieces of ours offered and two of his come over.
 */
export async function openTradeState(lab: Lab): Promise<void> {
  keepProfile();
  const mine = gear();
  G.profile.inventory = mine;
  setTradeNet({
    self: () => 'lab-self', host: () => 'lab-self', send: () => undefined,
    partner: (id) => (id === PARTNER ? G.player : null), inRun: () => false, best: () => GEAR_LEVEL,
  });
  tradeHeard(PARTNER, { t: 'tr?', id: TRADE_ID });
  answerTrade(true);
  for (const item of mine.slice(0, 3)) toggleOffer(item.id);
  const theirs = gear().slice(3, 5).map((item, at) => ({ ...item, id: `lab-theirs-${at}` }));
  tradeHeard(PARTNER, { t: 'tro', id: TRADE_ID, items: theirs, rev: 1 });
  await untilShown(lab, TRADE);
}

/** The trade cancelled, its link gone, its last word waited out, the inventory as it was. */
export async function closeTradeState(lab: Lab): Promise<void> {
  cancelTrade();
  setTradeNet(null);
  restore();
  const noteGone = (): boolean => document.getElementById('trade-note')?.classList.contains('hidden') ?? true;
  await lab.until(noteGone, NOTE_FRAMES, 'the trade\'s last word never went');
  await lab.step(KIT_FRAMES);
}
