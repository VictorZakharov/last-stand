// `lab guidewalk --heroes`: how long each hero takes to stand in the guide as a player clicks round his page (from
// play: "character loading taking forever when I click around in the guide", "when I click it reloads everything").
// The guide opens by G on the heroes with none of its pictures made, as on a first visit, and every hero is clicked,
// then every way he fights, on the browser's clock, from the click till he's drawn with that way's weapon; then all
// of them again; then once more from the pictures the browser kept, as on a later visit. Each click built a whole new
// hero behind a spinner, and the faces on the three tabs came after every foe's picture. So a way clicked must keep
// him in sight, and come within `WAY_MS`; a hero within `HERO_MS`; the tabs' faces within `FACES_MS` of G. Its canary,
// `rebuilt`, forgets him at each click, so he's built again behind a spinner, as he was.
import type { Lab, Pictured } from './lab';
import * as portraits from '../../../src/ui/guide/portraits';
import type { Who } from '../../../src/ui/guide/portraits';
import * as heroPaint from '../../../src/ui/guide/guideHeroPaint';
import * as store from '../../../src/ui/guide/portraitStore';
import { closeGuide } from '../../../src/ui/guide/index';
import { heroLooks, type HeroLooks } from './guideHeroLooks';
import { allInGuide, inGuide, pageReady } from './guideShown';
import { PartsSaid } from './progressSaid';

/** the longest a hero may take to show from his tab's click, and a way of his from its own (ms, the browser's clock) */
const HERO_MS = 1000;
const WAY_MS = 300;
/** the longest the three tabs' faces may take from G (ms), a hero or a way clicked as soon as the last one shows */
export const FACES_MS = 4500;
/** the most a picture is waited for (ms) */
const GIVEN_UP_MS = 8000;
/** the click pictured, from one way to another, and how long after it its picture is taken (ms) */
const PICTURED = { hero: 'warrior', from: 'shield', way: 'twoHanded', after: 100 };
/** the bytes of a pixel, and of a megabyte */
const PIXEL = 4;
const MB = 1e6;

/** A frame's time, as the walk takes it (ms). */
interface Framed { stepped: number; laid: number }

/** What the rounds are run with: the lab, a frame of the game's timed, and G pressed till the guide shows. */
export interface HeroTimesBy { lab: Lab; frame: () => Promise<Framed>; open: () => Promise<void>; rebuilt: boolean }

/** One click on the heroes' page and what it took to show him. */
interface Shown {
  name: string;
  /** a hero's tab, or a way of the one shown */
  way: boolean;
  ms: number;
  frames: number;
  /** the frames he was gone from his scene, a spinner in his place */
  gone: number;
  slowest: number;
}

/** What the clicks round the heroes' page cost. */
export interface HeroTimes {
  first: Shown[];
  again: Shown[];
  later: Shown[];
  facesMs: number;
  /** the making's work on the first visit, and on the later one */
  pieces: string;
  piecesLater: string;
  /** the large pictures kept while the guide is open, and what they hold (MB) */
  held: { count: number; mb: number };
  looks: HeroLooks | null;
  /** his page a moment after a click, as the player sees it */
  clicked: Pictured[];
}

const realNow = (): number => window.__labClock.realNow();
const place = (): HTMLElement | null => inGuide('.gh-hero');
const idsOf = (attribute: string): string[] =>
  allInGuide(`[data-${attribute}]`)
    .map((control) => control.getAttribute(`data-${attribute}`)!);

/** Whether he stands in his scene with the weapon it asks for, his page up (a click before it is lands on the last). */
function heroDrawn(): boolean {
  const at = place();
  if (!at || at.classList.contains('waiting')) return false;
  return portraits.portraitMade(at.dataset.foe as Who) !== null && pageReady();
}

/** Whether his scene is empty (asked through the module: main's side of an A/B has no stand-in). */
function heroGone(): boolean {
  const at = place();
  if (!at) return true;
  return heroPaint.heroShown ? !heroPaint.heroShown(at) : at.classList.contains('waiting');
}

/** The guide's control `selector` finds; an error saying what it shows where there's none. */
function control(selector: string): HTMLElement {
  const found = inGuide(selector);
  if (found) return found;
  const hidden = document.getElementById('guide')?.classList.contains('hidden');
  const shows = place()?.dataset.foe ?? 'no hero';
  throw new Error(`lab: no ${selector} in the guide (${hidden ? 'shut' : 'open'}, on ${shows}, `
    + `its ways ${idsOf('gw').join(', ') || 'none'})`);
}

/** `selector` clicked and waited for till he's drawn. */
async function clickedTill(by: HeroTimesBy, name: string, way: boolean, selector: string): Promise<Shown> {
  if (by.rebuilt) portraits.forgetPortraits();
  const began = realNow();
  await by.lab.clickOn(control(selector));
  const shown: Shown = { name, way, ms: Infinity, frames: 0, gone: 0, slowest: 0 };
  while (realNow() - began < GIVEN_UP_MS) {
    const { stepped, laid } = await by.frame();
    shown.frames++;
    shown.slowest = Math.max(shown.slowest, stepped + laid);
    if (heroGone()) shown.gone++;
    if (inGuide(selector)?.classList.contains('active') && heroDrawn()) {
      shown.ms = realNow() - began;
      break;
    }
  }
  return shown;
}

/** Every hero and every way of his clicked. */
async function round(by: HeroTimesBy): Promise<Shown[]> {
  const shown: Shown[] = [];
  for (const hero of idsOf('ge')) {
    shown.push(await clickedTill(by, hero, false, `[data-ge="${hero}"]`));
    for (const way of idsOf('gw')) {
      shown.push(await clickedTill(by, `${hero}: ${way}`, true, `[data-gw="${way}"]`));
    }
  }
  return shown;
}

/** The making's work since the pieces were last let go, by what it was: its model built, posed, drawn... */
function piecesSaid(): string {
  const kinds = new Map<string, { count: number; ms: number }>();
  for (const { what, ms } of portraits.portraitPieces) {
    const kind = what.replace(/^.*?: (?=\D)/, '').replace(/ \(piece \d+\)$/, '');
    const sum = kinds.get(kind) ?? { count: 0, ms: 0 };
    kinds.set(kind, { count: sum.count + 1, ms: sum.ms + ms });
  }
  if (!kinds.size) return 'none';
  return [...kinds].sort(([, a], [, b]) => b.ms - a.ms)
    .map(([kind, { count, ms }]) => `${kind} ${ms.toFixed(0)} ms (${count})`).join(', ');
}

/** The guide closed, its pictures forgotten and opened again by G on the heroes, as a first visit's. */
async function reopened(by: HeroTimesBy): Promise<void> {
  await by.lab.clickOn(document.querySelector<HTMLElement>('#guide [data-gs="heroes"]')!);
  await by.frame();
  closeGuide();
  await by.frame();
  portraits.forgetPortraits();
  portraits.stopGuidePortraits();
  portraits.portraitPieces.length = 0;
  await by.open();
}

/** `done` waited for, frame by frame; whether it came. */
async function until(by: HeroTimesBy, done: () => boolean): Promise<boolean> {
  const began = realNow();
  while (!done()) {
    if (realNow() - began > GIVEN_UP_MS) return false;
    await by.frame();
  }
  return true;
}

/** Whether every large picture is made (asked through the module: `main`'s side of an A/B makes none ahead). */
const largeMade = (): boolean => !(portraits.portraitsPending?.() ?? []).some((id) => id.startsWith('art:'));

/** The large pictures of the ways a round clicked. */
const waysIn = (round: Shown[]): Who[] =>
  round.filter((one) => one.way).map((one) => `art:${one.name.replace(': ', ':')}` as Who);

/** The large pictures held now, and what they hold. */
function largeHeld(first: Shown[]): HeroTimes['held'] {
  const made = waysIn(first).map((id) => portraits.portraitMade(id))
    .filter((pic): pic is HTMLCanvasElement => pic !== null);
  return { count: made.length, mb: made.reduce((sum, pic) => sum + pic.width * pic.height * PIXEL, 0) / MB };
}

/** The heroes' page opened as on a first visit and clicked round, again, and as on a later visit. */
export async function heroTimes(by: HeroTimesBy): Promise<HeroTimes> {
  const progress = new PartsSaid();
  progress.begin('Heroes on a first visit');
  await reopened(by);
  const began = realNow();
  let facesMs = Infinity;
  const faces = idsOf('ge').map((hero) => `hero:${hero}` as Who);
  const watched: HeroTimesBy = { ...by, frame: async () => {
    const time = await by.frame();
    if (facesMs === Infinity && faces.every((face) => portraits.portraitMade(face))) facesMs = realNow() - began;
    return time;
  } };
  const first = await round(watched);
  await until(watched, () => facesMs < Infinity);
  const pieces = piecesSaid();
  progress.begin('Heroes from memory');
  const again = await round(watched);
  const held = largeHeld(first);
  if (by.rebuilt) return { first, again, later: [], facesMs, pieces, piecesLater: '', held, looks: null, clicked: [] };
  progress.begin('Comparing each weapon with a separately built hero');
  const looks = await heroLooks(first.filter((one) => one.way).map((one) => one.name), (done) => until(by, done));
  progress.begin('Switching weapons before the next pose is ready');
  const clicked = await justClicked(by);
  progress.begin('Heroes from browser storage');
  const later = await laterVisit(by, waysIn(first));
  return { first, again, later, facesMs, pieces, piecesLater: piecesSaid(), held, looks, clicked };
}

/** His page a moment after a way never shown is clicked, on a first visit. */
async function justClicked(by: HeroTimesBy): Promise<Pictured[]> {
  const { hero, from, way, after } = PICTURED;
  await reopened(by);
  // (the page up first: a tab clicked where the guide was still laying it out was another control's place by then)
  await until(by, heroDrawn);
  await clickedTill(by, hero, false, `[data-ge="${hero}"]`);
  await clickedTill(by, from, true, `[data-gw="${from}"]`);
  const began = realNow();
  await by.lab.clickOn(control(`[data-gw="${way}"]`));
  while (realNow() - began < after) await by.frame();
  return [await by.lab.screenNow('a way clicked', [`${hero}, ${way}, ${after} ms after the click`])];
}

/** The round once more with the pictures kept by the browser, as a production build keeps them, and nothing else. */
async function laterVisit(by: HeroTimesBy, ways: Who[]): Promise<Shown[]> {
  const was = store.CACHE.on;
  store.CACHE.on = true;
  try {
    await reopened(by);
    await until(by, largeMade);
    // Encoding and storage finish after the pictures are drawn. A missing write must fail this round.
    const began = realNow();
    if (store.keptOne) for (const way of ways) {
      let picture = await store.keptOne(way);
      while (!picture) {
        if (realNow() - began > GIVEN_UP_MS) throw new Error(`lab: the browser never kept ${way} for the later visit`);
        await by.frame();
        picture = await store.keptOne(way);
      }
      picture.close();
    }
    await reopened(by);
    return await round(by);
  } finally {
    store.CACHE.on = was;
  }
}

const said = (ms: number): string => Number.isFinite(ms) ? `${ms.toFixed(0)} ms` : `not in ${GIVEN_UP_MS / 1000} s`;

/** A round's lines. */
function roundLines(title: string, shown: Shown[]): string[] {
  if (!shown.length) return [];
  return [title, ...shown.map((one) => `  ${one.name}: ${said(one.ms)}, ${one.frames} frames`
    + (one.gone ? `, gone for ${one.gone}` : '') + `, the slowest ${one.slowest.toFixed(1)} ms`)];
}

/** What the clicks cost, in lines, and what's wrong with it, the CPU having been slowed `slow` times. */
export function heroTimesReport(
  times: HeroTimes, slow: number,
): { lines: string[]; problems: string[]; moments: Pictured[] } {
  const { first, again, later, facesMs, pieces, piecesLater, held, looks, clicked } = times;
  const lines = [
    ...(slow > 1 ? [`the CPU slowed ${slow} times`] : []),
    `the three tabs' faces drawn ${said(facesMs)} after G`,
    ...roundLines('clicked on a first visit:', first),
    ...roundLines('clicked again:', again),
    ...roundLines('clicked on a later visit, from what the browser kept:', later),
    `the pictures' making on the first visit: ${pieces}`,
    ...(piecesLater ? [`and on the later one: ${piecesLater}`] : []),
    `the large pictures held while the guide is open: ${held.count}, ${held.mb.toFixed(1)} MB`,
    ...(looks ? [looks.line] : []),
  ];
  const each = [...first, ...again, ...later];
  const late = each.filter((one) => one.ms > (one.way ? WAY_MS : HERO_MS) * slow);
  const gone = each.filter((one) => one.way && one.gone);
  const named = (some: Shown[]): string => some.map((one) => `${one.name} ${said(one.ms)}`).join(', ');
  return { lines, moments: [...clicked, ...looks?.pictures ?? []], problems: [
    ...(late.length
      ? [`shown late (a hero over ${HERO_MS * slow} ms, a way over ${WAY_MS * slow}): ${named(late)}`] : []),
    ...(gone.length ? [`gone while his weapon changed: ${named(gone)}`] : []),
    ...(facesMs > FACES_MS * slow ? [`the tabs' faces took ${said(facesMs)}, over ${FACES_MS * slow} ms`] : []),
    ...(looks?.problem ? [looks.problem] : []),
  ] };
}
