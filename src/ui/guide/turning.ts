// The guide's pages turned (`index.ts`). A page is made once, a few frames' worth of it at a time, and kept
// (`leaves.ts`): a click whose page is made turns two boxes over, in the frame it comes in; one whose page isn't keeps
// what's shown until it is. What's likely to be clicked is made ahead of the click: what the mouse is over or a finger
// presses first, then the pages a step away (`nextTo`), one at a time in what the frames leave, as many as `KEPT` has
// room for. The guide holds the game, so a page made since it opened is still true as it's turned to; closed, it keeps
// none.
import { CLASSES, CLASS_IDS } from '../../data/classes/index';
import type { ClassDef } from '../../types';
import { onFrame, type Panel } from '../kit/panel';
import { perfClock } from '../../core/perfClock';
import { paceAhead } from '../kit/kitCounts';
import { scrolledBy, scrollToTop } from '../kit/drawn';
import { hoverAgain } from '../kit/forward';
import { drawnFor } from '../kit/press';
import { engineCanvas } from '../../engine/index';
import { input } from '../../core/input';
import { atlasSide, shrinkAtlas } from '../overlay/atlas';
import { artOf, heroCard, pickOf, setPick, withWay } from './heroes';
import { heroArt, heroIn, isHeroArt } from './heroArt';
import { askFigure } from './hallFigure';
import { showStanding } from './guideHeroPaint';
import { waysOf } from './heroWays';
import { drawHeld, hurryPortrait, hurryPortraits, portrait, portraitMade, standIn, type Who } from './portraits';
import { pageMade } from './guideSheet';
import { SECTIONS, entries, listOf, pageKey, sameSpot, spotOf, type GuideSection, type Spot } from './entries';
import { Leaves, leafChanged } from './leaves';

/** how much of the label atlas the pages kept made may hold: this many times the screen's pixels, fewer where it's played
 *  by touch (a phone's memory), at most `px` of them, a page about to be made counted at `next` of the screen; and the
 *  most cards of a hero's page */
export const KEPT = { screens: 3, touch: 1.8, px: 14e6, next: 0.6, cards: 5 };
/** the most frames a click's page is waited for before it's shown as it comes; and the guide as it opens, so many ms and
 *  frames (a skill's painting may be on a slow network still: its place keeps its size) */
const MOST_WAIT = 40;
const OPEN_WAIT = { ms: 1500, frames: 12 };
/** A lab canary's (`lab guidewalk --open`): the guide shown as it's made, never held out of sight till it's whole. */
export const SHOW = { whole: true };
/** the most frames the rest of a page shown before it was whole is waited for before others are made */
const MOST_FILL = 120;
/** the frames after a turn nothing is made ahead in: the one it's drawn in and the next have their own to do */
const STILL_AFTER = 3;
/** what a frame may take of a page made out of sight: ahead of anything asking for it, for what the mouse is over, for
 *  what's pressed, for what's clicked, waited for by then: in fewer frames, each longer; and for the guide as it
 *  opens */
const PACE = {
  quiet: { least: 2, ms: 1.5, most: 40, px: 180_000 },
  pointed: { least: 4, ms: 2, most: 60, px: 240_000 },
  pressed: { least: 10, ms: 5, most: 160, px: 520_000 },
  waited: { least: 12, ms: 6, most: 200, px: 700_000 },
  // Following the sheet and painting it each get this much time, before the upload. A large first batch
  // could block input for over 100 ms even with the guide still out of sight.
  opening: { least: 16, ms: 16, most: 160, px: 1_500_000 },
};

/** One section's part of the guide: its list, and its pages. */
interface Part { body: HTMLElement; list: HTMLElement; pages: Leaves }

const parts = new Map<GuideSection, Part>();
let bodies: Leaves | null = null;
/** each hero's page's cards */
const cardsOf = new WeakMap<HTMLElement, Leaves>();

let shown: Spot | null = null;
/** the page clicked and not made yet, and the frames it's been waited for */
let clicked: Spot | null = null;
let waited = 0;
/** what the mouse is over, whether it's pressed there, the page being made ahead, and those to make after it */
let pointed: Spot | null = null;
let pressed = false;
let making: Spot | null = null;
let ahead: Spot[] = [];
/** The order of the pages a step from the one shown, starting at one. Zero is for the player's own choices. */
let near = new Map<string, number>();
/** the turn still to be finished (`finish`), and the frames since the last */
let unfinished: { was: Spot | null } | null = null;
let still = 0;
/** the frames the page shown has been filled in for (`MOST_FILL`) */
let filled = 0;

/** The place shown. */
export const shownSpot = (): Spot | null => shown;
/** The place last clicked: the one shown, or the one it's being turned to. */
export const askedSpot = (): Spot | null => clicked ?? shown;

// --- making -----------------------------------------------------------------------------------------------------------

/** A box of `className` holding `html`. */
function boxOf(tag: string, className: string, html = ''): HTMLElement {
  const box = document.createElement(tag);
  box.className = className;
  box.innerHTML = html;
  fillPortraits(box);
  return box;
}

/** Every picture laid in `box` filled in: at once if it's made, else as it's made, its place showing it's on its way
 *  till then (`.waiting`). */
function fillPortraits(box: HTMLElement): void {
  box.querySelectorAll<HTMLElement>('.gd-pic.waiting').forEach((place) => {
    const id = place.dataset.foe as Who;
    const fill = (made: HTMLCanvasElement | null): void => {
      place.classList.remove('waiting');
      // (the kit draws the picture itself, from the one made: `guidePaint.ts`)
      if (!made) place.classList.add('none');
    };
    const made = portraitMade(id);
    if (made) fill(made);
    else {
      if (isHeroArt(id) && !standIn(id)) askFigure(heroIn(id)!, (picture) => {
        if (!place.classList.contains('waiting') || standIn(id)) return;
        showStanding(place, picture);
        leafChanged(place);
      });
      void portrait(id, true).then((picture) => {
        fill(picture);
        leafChanged(place);
      });
    }
  });
}

/** `section`'s part of the guide, made the first time it's asked for. What's later in the markup is drawn over and
 *  painted after: a hero's list comes after his page, to lie over his scene, and the others' before theirs. */
function partOf(section: GuideSection): Part {
  const known = parts.get(section);
  if (known) return known;
  const heroes = section === 'heroes';
  const body = boxOf('div', `gd-body${heroes ? ' heroes' : ''}`);
  body.dataset.section = section;
  const list = listOf(section);
  fillPortraits(list);
  const box = boxOf('div', 'gd-leaves');
  body.append(...(heroes ? [box, list] : [list, box]));
  const part = { body, list, pages: new Leaves(box) };
  parts.set(section, part);
  return part;
}

/** `spot`'s page made, the card it opens on in it. */
function pageOf(spot: Spot): HTMLElement {
  const entry = entries(spot.section).find((each) => each.id === spot.entry);
  const page = boxOf('article', 'gd-page', entry?.page(spot.pick) ?? '');
  const box = page.querySelector<HTMLElement>('.gh-cards');
  if (box && spot.pick) {
    const cards = new Leaves(box);
    cardsOf.set(page, cards);
    cards.ask(spot.pick.card, () => cardOf(spot));
    cards.show(spot.pick.card);
  }
  return page;
}

const cardOf = (spot: Spot): HTMLElement => boxOf('div', 'gh-card', heroCard(CLASSES[spot.entry], spot.pick!));

/** Whether `spot`'s page is made whole; begun if it isn't. Asked once a frame of a page waited for. */
function made(spot: Spot): boolean {
  const { body, list, pages } = partOf(spot.section);
  bodies!.ask(spot.section, () => body, list);
  const page = pages.ask(pageKey(spot), () => pageOf(spot));
  const cards = cardsOf.get(page);
  if (cards && spot.pick) {
    cards.ask(spot.pick.card, () => cardOf(spot));
    const spare = cards.others().filter((key) => key !== spot.pick!.card);
    for (const key of spare.slice(0, Math.max(0, spare.length + 2 - KEPT.cards))) cards.drop(key);
  }
  const whole = [bodies!.ready(spot.section), pages.ready(pageKey(spot)),
    !cards || !spot.pick || cards.ready(spot.pick.card)];
  return whole.every(Boolean);
}

/** Whether `spot`'s page is kept already, made or being made. */
const kept = (spot: Spot): boolean => !!parts.get(spot.section)?.pages.element(pageKey(spot));

/** What a page is told from every other of the guide's by. */
const placeOf = (section: GuideSection, key: string): string => `${section}/${key}`;

/** The pages kept, those to keep first ahead: the one shown, the one clicked and the one under the mouse, then those a
 *  step from the one shown, then the rest, the last asked for first; and the atlas pixels each holds that none before
 *  it does (a picture several of them show is one). */
function pagesKept(): { pages: Leaves; key: string; place: string; rank: number; px: number }[] {
  const wanted = new Set([shown, clicked, pointed].flatMap((spot) => (spot ? placeOf(spot.section, pageKey(spot)) : [])));
  const seen: Parameters<Panel['heldPixels']>[0] = new Set();
  return [...parts].flatMap(([section, { pages }]) => [pages.shown, ...pages.others()].filter(Boolean).map((key) => {
    const place = placeOf(section, key);
    const rank = wanted.has(place) ? 0 : near.get(place) ?? near.size + 1;
    return { pages, key, place, rank, asked: pages.askedAt(key) };
  })).sort((one, other) => one.rank - other.rank || other.asked - one.asked)
    .map((page) => ({ ...page, px: drawnFor(page.pages.element(page.key)!)?.heldPixels(seen) ?? 0 }));
}

/** The pages kept and the atlas pixels each holds, those to keep first ahead (a harness's: `lab guidewalk --clicks`). */
export const pagesHeld = (): { place: string; px: number }[] => pagesKept().map(({ place, px }) => ({ place, px }));
/** The most atlas pixels the pages kept may hold on a screen of `screen` px. */
export const mostHeld = (screen: number): number =>
  Math.min(KEPT.px, (input.touchMode ? KEPT.touch : KEPT.screens) * screen);

/** Make room in preparation order. A spare page may displace a less likely one, never a page that comes
 *  before it. Otherwise keeping a distant tab could prevent the very next tip from being prepared. */
function roomMade(priority = 0): boolean {
  const canvas = engineCanvas();
  const screen = canvas ? canvas.width * canvas.height : 0;
  let room = mostHeld(screen) - KEPT.next * screen;
  let roomy = true;
  for (const { pages, key, rank, px } of pagesKept()) {
    room -= px;
    if (room >= 0 || rank === 0) continue;
    if (rank <= priority) roomy = false;
    else pages.drop(key);
  }
  return roomy;
}

// --- turning ----------------------------------------------------------------------------------------------------------

/** `button` marked as the one chosen, or no longer. */
function mark(button: Element, on: boolean): void {
  if (button.classList.contains('active') === on) return;
  button.classList.toggle('active', on);
  if (button.hasAttribute('aria-selected')) button.setAttribute('aria-selected', String(on));
}

/** Whether `spot`'s page was made whole, its card too: a click turns to it at once. */
function standsReady(spot: Spot): boolean {
  const pages = parts.get(spot.section)?.pages;
  const page = pages?.element(pageKey(spot));
  if (!page || !pages!.made(pageKey(spot)) || !bodies!.made(spot.section)) return false;
  return !spot.pick || (cardsOf.get(page)?.made(spot.pick.card) ?? true);
}

/** `spot` shown in the place of what is: the swap alone, a class of the box that goes and of the one that comes. The
 *  rest of it (`finish`) is the frame's own, before it's drawn. */
function turn(spot: Spot): void {
  const { pages } = partOf(spot.section);
  bodies!.show(spot.section);
  pages.show(pageKey(spot));
  if (spot.pick) cardsOf.get(pages.element(pageKey(spot))!)?.show(spot.pick.card);
  unfinished ??= { was: shown };
  shown = spot;
  clicked = null;
}

/** The turn finished in the frame it's drawn in: the controls marked, and what was scrolled back at its top. */
function finish(spot: Spot, was: Spot | null): void {
  const { list, pages } = partOf(spot.section);
  const page = pages.element(pageKey(spot))!;
  const other = !was || was.section !== spot.section || pageKey(was) !== pageKey(spot);
  if (spot.pick) {
    const { card } = spot.pick;
    setPick(CLASSES[spot.entry], spot.pick);
    for (const button of page.querySelectorAll<HTMLElement>('.gh-tile, .gh-combo')) mark(button, button.dataset.gp === card);
    toTop(cardsOf.get(page)?.element(card)?.querySelector('.gh-told'));
  }
  if (!other) return;
  // (of the page that goes, the card it's on is kept)
  const last = was && cardsOf.get(parts.get(was.section)?.pages.element(pageKey(was)) ?? page);
  if (last && last !== cardsOf.get(page)) for (const key of last.others()) last.drop(key);
  markPlace(spot, list);
  toTop(page);
}

/** `spot`'s entry marked in its section's list, and the section among the tabs. */
function markPlace(spot: Spot, list: HTMLElement): void {
  for (const button of list.querySelectorAll<HTMLElement>('.gd-entry')) mark(button, button.dataset.ge === spot.entry);
  document.querySelectorAll<HTMLElement>('#guide [data-gs]').forEach((tab) => mark(tab, tab.dataset.gs === spot.section));
}

/** `element`'s scroll back at its top, where it was left down its page. */
function toTop(element: Element | null | undefined): void {
  if (element && scrolledBy(element) > 0) scrollToTop(element);
}

/** The pictures `spot` shows and may show next asked for in the order they're made: its page's own; its list's; the
 *  hero the heroes' tab opens on, the faces on the tabs and each other hero as his page opens; then the rest, every way
 *  of each hero before the foes where he's shown. (Each hero is built once for all of his: `portraits.ts`.) */
function askPictures(spot: Spot): void {
  const foesOf = (section: GuideSection): Who[] => entries(section).flatMap((entry) => entry.foe ?? []);
  const face = (cls: ClassDef): Who => `hero:${cls.id}`;
  const arts = (cls: ClassDef): Who[] => waysOf(cls).map((way) => heroArt(cls.id, way.id));
  const heroes = spot.section === 'heroes';
  const mine = CLASSES[heroes ? spot.entry : spotOf('heroes').entry];
  const others = CLASS_IDS.map((id) => CLASSES[id]).filter((cls) => cls !== mine);
  const theirs = [artOf(mine), face(mine), ...others.map(face), ...others.map((cls) => artOf(cls))];
  const listed = foesOf(spot.section);
  hurryPortraits([...listed, ...theirs, ...(heroes ? [mine, ...others].flatMap(arts) : []), ...foesOf('foes'),
    ...foesOf('bosses'), ...[mine, ...others].flatMap(arts)], heroes);
  const own = heroes ? artOf(mine) : entries(spot.section).find((entry) => entry.id === spot.entry)?.foe;
  if (own) hurryPortrait(own);
}

/** The places a click away from `spot`, the likeliest first: nearby heroes, then their ways to fight; the
 *  entries next to one in its list, on both sides; each other section as its tab opens it. */
function nextTo(spot: Spot): Spot[] {
  const sections = SECTIONS.filter(({ id }) => id !== spot.section).map(({ id }) => spotOf(id));
  const list = entries(spot.section);
  if (spot.section !== 'heroes') {
    const at = list.findIndex((entry) => entry.id === spot.entry);
    const near = [1, -1, 2, -2, 3, 4].flatMap((step) => list[at + step] ?? []);
    return [...near.slice(0, 2).map((entry) => spotOf(spot.section, entry.id)), ...sections,
      ...near.slice(2).map((entry) => spotOf(spot.section, entry.id))];
  }
  const ways = (cls: ClassDef): Spot[] => waysOf(cls).filter((way) => way.id !== pickOf(cls).way)
    .map((way) => ({ section: 'heroes', entry: cls.id, pick: withWay(cls, way.id) }));
  // A new hero needs his own name and skill paintings. Make the next tab first, before the many weapons
  // of the hero already on screen. A pointer over a weapon still takes priority.
  const at = list.findIndex((entry) => entry.id === spot.entry);
  const others = [...list.slice(at + 1), ...list.slice(0, at)].map((entry) => CLASSES[entry.id]);
  return [...others.map((cls) => spotOf('heroes', cls.id)), ...ways(CLASSES[spot.entry]), ...sections,
    ...others.flatMap(ways)];
}

/** `passed`'s page let go where it isn't made yet, unless it's `wanted`'s too: pages are made in the order they stand
 *  in, and what's wanted now would wait for it. */
function giveUp(passed: Spot | null, wanted: Spot): void {
  const pages = passed && parts.get(passed.section)?.pages;
  if (!pages || placeOf(passed.section, pageKey(passed)) === placeOf(wanted.section, pageKey(wanted))) return;
  if (pages.shown !== pageKey(passed) && !pages.made(pageKey(passed))) pages.drop(pageKey(passed));
}

/** Turned to `spot`: now if its page is made, else the frame it is. */
export function turnTo(spot: Spot): void {
  if (sameSpot(spot, shown)) {
    clicked = null;
    return;
  }
  // (clicked past before it was made: what's clicked now goes first)
  giveUp(clicked, spot);
  giveUp(making, spot);
  making = null;
  waited = 0;
  clicked = spot;
  pointed = null;
  if (standsReady(spot)) turn(spot);
  else if (spot.pick) {
    // Pose the weapon while the page is being laid out. Waiting for its first visible frame added the
    // whole page's preparation to the wait for a weapon the guide had never shown.
    const art = artOf(CLASSES[spot.entry], spot.pick.way);
    if (!portraitMade(art)) hurryPortrait(art);
  }
}

/** `spot`'s page made next, ahead of its click (none: nothing the mouse is over turns the page); the sooner where it's
 *  pressed already (`press`): the button is held for some 80 ms of a click, and a finger comes over nothing before. */
export function readySoon(spot: Spot | null, press = false): void {
  pointed = spot && !sameSpot(spot, shown) ? spot : null;
  pressed = press;
}

/** The guide's pages begun anew as it opens on `spot`, and `whole` run in the frame all of it is made: its head, its
 *  list and its page. The guide is out of sight till then (`.coming`): shown as it was made, its book came empty, then
 *  its list over four frames, each entry as tall as the book for one, then its page. */
export function beginAt(spot: Spot, whole: () => void): void {
  const box = document.querySelector<HTMLElement>('#guide .gd-bodies')!;
  document.querySelector<HTMLElement>('#guide .gd-sections')!.innerHTML = SECTIONS.map(({ id, label }) =>
    `<button class="tab" data-gs="${id}" role="tab" aria-selected="false">${label}</button>`).join('');
  parts.clear();
  if (!bodies) sideBefore = atlasSide();
  bodies = new Leaves(box);
  shown = pointed = making = null;
  open = true;
  made(spot);
  bodies.show(spot.section);
  markPlace(spot, partOf(spot.section).list);
  clicked = spot;
  waited = 0;
  opened = whole;
  openedAt = perfClock.now();
  if (!SHOW.whole) showBook();
}

let open = false;
/** what shows the guide once it's made as it opens, none once it has */
let opened: (() => void) | null = null;
/** when it began to open (ms) */
let openedAt = 0;

/** The guide put in sight. */
function showBook(): void {
  opened?.();
  opened = null;
}
/** the label atlas's side as the guide opened (px), given back once its pages are let go; 0 with nothing to give */
let sideBefore = 0;

/** The guide closed: its pages let go, one a frame. */
export function endPages(): void {
  open = false;
  showBook();
  shown = clicked = pointed = making = null;
  ahead = [];
  unfinished = null;
  paceAhead(null);
}

/** Every page, list and card let go but those shown and clicked, to be made again as they're likely to be clicked (a
 *  harness's canary lets them go at every click: `lab guidewalk --clicks`). */
export function letGoOthers(): void {
  if (!open) return;
  making = null;
  const keep = [shown, clicked].filter((spot) => !!spot);
  for (const [section, { pages }] of [...parts]) {
    const stays = keep.filter((spot) => spot.section === section);
    if (!stays.length) {
      bodies!.drop(section);
      parts.delete(section);
      continue;
    }
    for (const key of pages.others()) if (!stays.some((spot) => pageKey(spot) === key)) pages.drop(key);
    for (const key of [pages.shown, ...pages.others()].filter(Boolean)) {
      const cards = cardsOf.get(pages.element(key)!);
      for (const card of cards?.others() ?? []) if (!stays.some((spot) => spot.pick?.card === card)) cards!.drop(card);
    }
  }
  if (shown) ahead = nextTo(shown);
}
// (a window of another size lays every page out anew)
addEventListener('resize', letGoOthers);

/** Whether a page can be made ahead: made before its own picture is, that would be painted into it apart. */
function pictured(spot: Spot): boolean {
  const own = spot.pick ? artOf(CLASSES[spot.entry], spot.pick.way)
    : entries(spot.section).find((entry) => entry.id === spot.entry)?.foe;
  return !own || !!portraitMade(own);
}

/** Every page and card made and out of sight left alone by the kit till it's asked for again. */
function settle(): void {
  for (const { pages } of parts.values()) {
    for (const key of [pages.shown, ...pages.others()].filter(Boolean)) cardsOf.get(pages.element(key)!)?.settle();
    pages.settle();
  }
  bodies!.settle((section) => {
    const pages = parts.get(section as GuideSection)?.pages;
    return !!pages?.shown && !pages.made(pages.shown);
  });
}

/** The turn made since the last frame finished in this one (`finish`); whether there was one. */
function turned(): boolean {
  if (!unfinished) return false;
  finish(shown!, unfinished.was);
  unfinished = null;
  still = 0;
  filled = 0;
  return true;
}

/** Whether what's waited for `frames` frames is put up as it stands. */
const waitedOut = (frames: number): boolean => (opened
  ? frames > OPEN_WAIT.frames && perfClock.now() - openedAt > OPEN_WAIT.ms : frames > MOST_WAIT);

/** A frame of the guide, before its sheet follows it: the page clicked turned to once it's made, else one made ahead. */
function step(): void {
  if (!open) {
    // (closed, a page a frame let go: all at once they held the frame it closed in)
    for (const { pages } of parts.values()) {
      const key = pages.others()[0] ?? pages.shown;
      if (key) {
        pages.drop(key);
        return;
      }
    }
    if (sideBefore) shrinkAtlas(sideBefore);
    sideBefore = 0;
    bodies = null;
    return;
  }
  const byClick = turned();
  if (clicked) {
    paceAhead(opened ? PACE.opening : PACE.waited);
    if (!waited && !kept(clicked)) roomMade();
    const whole = made(clicked) && (!opened || pageMade(document.querySelector('#guide .gd-head')!));
    if (!whole && !waitedOut(++waited)) return;
    showBook();
    turn(clicked);
    turned();
    return;
  }
  if (byClick) return;
  still++;
  if (still === 1) {
    // (another page's control is under the mouse now, which it hasn't moved over)
    hoverAgain();
    askPictures(shown!);
    ahead = nextTo(shown!);
    near = new Map(ahead.map((each, i) => [placeOf(each.section, pageKey(each)), i + 1]));
  }
  if (still < STILL_AFTER && !pointed) return;
  if (!standsReady(shown!) && filled++ < MOST_FILL) {
    // (shown before it was whole: the rest of it first, as fast as what shows is made)
    paceAhead(null);
    made(shown!);
    return;
  }
  if (making && pointed && !sameSpot(making, pointed)) {
    giveUp(making, pointed);
    ahead.unshift(making);
    making = null;
  }
  if (making) paceAhead(!sameSpot(making, pointed) ? PACE.quiet : pressed ? PACE.pressed : PACE.pointed);
  if (making && !made(making)) return;
  if (making && sameSpot(making, pointed)) pointed = null;
  making = null;
  settle();
  const at = drawHeld() ? -1 : ahead.findIndex(pictured);
  const next = pointed ?? (at >= 0 ? ahead.splice(at, 1)[0] : null);
  if (!next) {
    paceAhead(null);
    return;
  }
  const priority = next === pointed ? 0 : near.get(placeOf(next.section, pageKey(next))) ?? near.size + 1;
  if (!kept(next) && !roomMade(priority)) {
    ahead = [];
    return;
  }
  making = next;
  made(next);
}
// (from the module's start, so before the sheet's own frame: a page turned here is drawn in the frame it's turned in)
onFrame(step);
