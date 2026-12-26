// `lab ui`'s state of the study's tracker on touch (src/ui/screens/study/trackPlace.ts): a real study begun in the
// library, the tracker shown at the top as he walks to his book. From Kenneth's play on a phone (#964): it ran under
// the touch row's Bag and Map. It's judged inside the window and over none of the corners' controls, the touch row's
// buttons each, the minimap's column or the leave prompt; and it must stand where it stood with the row's Use shown
// with long words, and a moment later as he walks (from Victor: no layout shift). Its canary leaves it at its sheet's
// place, the top's middle, as it was.
import { G } from '../../../src/state';
import { outsideOf } from '../../../src/data/houses';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { beginStudy, leaveStudy, studying } from '../../../src/game/study';
import { crestNow } from '../../../src/ui/crestBlow';
import { trackPlaced, trackPlant } from '../../../src/ui/screens/study/trackPlace';
import { safeInsets } from '../../../src/ui/kit/safeArea';
import { uiScales } from '../../../src/ui/scale';
import type { EnemyId } from '../../../src/data/enemies';
import type { Found, Planted } from './uiKit';
import { boxOf, touchMode } from './uiTouch';
import type { Lab } from './lab';

/** what the tracker may not lie over after the village entrance */
const AROUND = ['#touch-village .tv-use', '#touch-village .tv-bag', '#touch-village .tv-map', '#btn-pause',
  '#btn-full', '#btn-view', '#btn-scores', '#minimap-wrap', '#training', '#party', '#study-leave'];
/** the foe studied */
const FOE: EnemyId = 'imp';
/** Use's words at their longest as the row shows them: a held door's, on the house with the longest name */
const USE_SAYS = 'Hold · Enter the House of Records';
/** Real time for a first visit to build the room and seat Hollis, as in medallionGift. */
const ROOM_MS = 30000;
/** As in lab crest, allow the entrance up to 14 seconds of game time, yielding to the real fade. */
const CREST_FRAMES = 60 * 14;
const CREST_STEP = 30;
/** frames for the tracker to be shown and placed, and for Use's words to be laid out */
const SHOW_FRAMES = 3;
/** frames he walks on before the tracker's place is read again */
const WALK_FRAMES = 30;
/** how far its box may move as Use comes and as he walks (css px) */
const STILL_SLACK = 0.5;
/** the problem its canary must raise */
export const TRACK_CANARY: Planted = {
  name: 'lies over #touch-village', what: 'the tracker left at the top\'s middle, its sheet\'s place',
};

/** The library walked into on touch, and a study begun there. */
export async function openTrack(lab: Lab): Promise<void> {
  await touchMode(lab);
  await intoStudy(lab);
}

/** The library walked into, and a study begun there. */
export async function intoStudy(lab: Lab): Promise<void> {
  if (G.arena.room !== 'library') {
    // Returning from hero selection starts the crest again. Its SVGs paint during the fade alone.
    for (let frame = 0; crestNow().state !== 'gone'; frame += CREST_STEP) {
      if (frame >= CREST_FRAMES) throw new Error('lab: the village crest never faded before entering the library');
      await lab.step(CREST_STEP);
      await window.__labClock.realFrame();
    }
    const out = outsideOf('library');
    G.player.pos.set(out.x, G.player.pos.y, out.z);
    enterRoom('library');
  }
  const deadline = window.__labClock.realNow() + ROOM_MS;
  while (G.arena.room !== 'library') {
    if (window.__labClock.realNow() >= deadline) throw new Error('lab: the library never opened');
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  if (!beginStudy(FOE)) throw new Error('lab: ui: no study could be begun in the library');
  await lab.step(SHOW_FRAMES);
}

/** The study left, the library too. */
export async function closeTrack(lab: Lab): Promise<void> {
  leaveStudy();
  leaveRoom(true);
  await lab.step(SHOW_FRAMES);
}

/** A box in a line: its size and where it stands. */
function said(box: DOMRect): string {
  return `${box.width.toFixed(0)}x${box.height.toFixed(0)} px from ${box.left.toFixed(0)}, ${box.top.toFixed(0)}`;
}

/** Whether `a` and `b` stand apart by no more than the slack. */
function sameBox(a: DOMRect, b: DOMRect): boolean {
  const moved = [a.left - b.left, a.top - b.top, a.width - b.width, a.height - b.height];
  return moved.every((d) => Math.abs(d) <= STILL_SLACK);
}

/** The tracker as it shows now: inside the window, over nothing round it. */
function laidOut(state: string, when: string): { box: DOMRect | null; problems: string[] } {
  const box = boxOf('#study-track');
  if (!box) return { box, problems: [`${state}: the study's tracker isn't shown ${when}`] };
  const problems: string[] = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    problems.push(`${state}: the tracker reaches past the window ${when}`);
  }
  for (const selector of AROUND) {
    const other = boxOf(selector);
    if (!other) continue;
    const over = box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom;
    if (!over) continue;
    const named = selector.startsWith('#touch-village') ? '#touch-village' : selector;
    problems.push(`${state}: the tracker lies over ${named} (${selector}) ${when}`);
  }
  return { box, problems };
}

/** Use shown with its longest words (as the game writes them: kept till what it says changes), then put back. */
async function withUse<T>(lab: Lab, read: () => T): Promise<T> {
  const use = document.querySelector<HTMLElement>('#touch-village .tv-use');
  const words = use?.querySelector('.tv-says');
  if (!use || !words) return read();
  const was = { text: words.textContent, hidden: use.classList.contains('hidden') };
  words.textContent = USE_SAYS;
  use.classList.remove('hidden');
  await lab.step(SHOW_FRAMES);
  const found = read();
  words.textContent = was.text;
  use.classList.toggle('hidden', was.hidden);
  await lab.step(SHOW_FRAMES);
  return found;
}

/** The tracker's checks: as it shows, with Use shown, and as he walks on. */
async function judged(lab: Lab, state: string): Promise<Found> {
  const first = laidOut(state, 'as the study begins');
  // (where its module placed it against its sheet's own place: the top's middle, under the safe area)
  const placed = trackPlaced();
  const wide = Math.min(560 * uiScales.ui, innerWidth * 0.92);
  const sheet = { left: (innerWidth - wide) / 2, top: safeInsets().top + 10 * uiScales.ui };
  const across = placed ? Math.round(placed.left - sheet.left) : 0;
  const down = placed ? Math.round(placed.top - sheet.top) : 0;
  const moved = `moved ${across}px across and ${down}px down from its sheet's place`;
  const lines = first.box ? [`  the tracker: ${said(first.box)}, ${moved}, ${studying()?.phase ?? 'no study'}`] : [];
  const problems = [...first.problems];
  const used = await withUse(lab, () => laidOut(state, 'with Use shown'));
  problems.push(...used.problems);
  await lab.step(WALK_FRAMES);
  const walked = laidOut(state, `${WALK_FRAMES} frames on`);
  problems.push(...walked.problems);
  for (const [box, when] of [[used.box, 'as Use shows'], [walked.box, 'as he walks']] as const) {
    if (first.box && box && !sameBox(first.box, box)) {
      problems.push(`${state}: the tracker moves ${when} (${said(first.box)} to ${said(box)})`);
    }
  }
  return { lines, problems };
}

/** Its check; with the canary, again with the tracker left at its sheet's place. */
export async function trackChecked(lab: Lab, state: string, canary: boolean): Promise<Found> {
  const found = await judged(lab, state);
  if (!canary) return found;
  trackPlant.atSheet = true;
  await lab.step(SHOW_FRAMES);
  const planted = await withUse(lab, () => laidOut(state, 'at its sheet\'s place, Use shown'));
  trackPlant.atSheet = false;
  await lab.step(SHOW_FRAMES);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}
