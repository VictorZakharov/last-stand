// `lab ui`'s states of "Insight learnt" (src/ui/screens/study/learnt.ts: the pop-up as a study's last book is read),
// by the mouse and by touch: in the library, the study's tracker shown over it as it is while the last book goes back,
// the pop-up shown as the game shows it (`studyNews`). From Kenneth (#964): "Move it from the middle of the screen to
// the right side, right up against the right edge. Check it at every UI size (desktop and phone) with no overlap."
// It's judged inside the window, against its right edge, and over none of what stands round it (the tracker, the
// minimap's column, the touch buttons, the leave prompt). Its canary moves it back to the middle, under the tracker.
import { G } from '../../../src/state';
import { outsideOf } from '../../../src/data/houses';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { studyNews } from '../../../src/game/study';
import { learntShown } from '../../../src/ui/screens/study/learnt';
import { foeName } from '../../../src/ui/screens/study/foeNames';
import { portrait, portraitMade } from '../../../src/ui/guide/portraits';
import type { EnemyId } from '../../../src/data/enemies';
import { settleAnimations, type Found, type Planted } from './uiKit';
import { boxOf, touchMode } from './uiTouch';
import { realWait, type Lab } from './lab';

/** what the pop-up may not lie over (each where it shows) */
const AROUND = ['#study-track', '#study-leave', '#minimap-wrap', '#training', '#touch-village', '#touch-skills',
  '#btn-pause', '#btn-full', '#btn-view', '#btn-scores', '#bottombar', '#party', '#coop-bar', '.menu-crest .logo'];
/** a fact as the tracker shows one, two lines' worth */
const FACT = 'It flees from the light of a raised torch, and returns when it fades.';
/** the foe it's shown for */
const FOE: EnemyId = 'imp';
/** the most real time the foe's picture may take to be made (ms): made on the browser's own time */
const PICTURE_MS = 20000;
/** how far its right side may stand off the window's (css px) */
const EDGE_SLACK = 1;
/** frames for it to be laid out and slid in */
const SHOW_FRAMES = 3;
/** the most frames the library is waited for, and the pop-up's fade after it's left */
const ROOM_FRAMES = 900;
const FADE_FRAMES = 60;
/** the problem its canary must raise */
export const LEARNT_CANARY: Planted = {
  name: 'stands off the right edge', what: 'the pop-up moved back to the middle',
};

/** The tracker shown as a study's last book shows it (the study itself isn't run: its words are set as it sets
 *  them). */
function showTracker(): void {
  const track = document.getElementById('study-track')!;
  track.querySelector('.st-title')!.textContent = `Studying ${foeName(FOE)}`;
  track.querySelector('.st-book')!.textContent = 'Book 4 of 4';
  track.querySelector('.st-fact')!.textContent = FACT;
  track.classList.remove('hidden');
}

/** Frames on, with a little of the browser's own time each, till the foe's picture is made (the guide's). */
async function pictureMade(lab: Lab): Promise<void> {
  const giveUp = window.__labClock.realNow() + PICTURE_MS;
  void portrait(FOE);
  while (!portraitMade(FOE)) {
    if (window.__labClock.realNow() > giveUp) throw new Error('lab: ui: the picture of the foe was never made');
    await lab.step(1);
    await realWait(5);
  }
}

/** The library walked into and the pop-up shown there under the tracker, in touch mode where `touch`. */
export async function openLearnt(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  if (G.arena.room !== 'library') {
    const out = outsideOf('library');
    G.player.pos.set(out.x, G.player.pos.y, out.z);
    enterRoom('library');
    await lab.until(() => G.arena.room === 'library', ROOM_FRAMES, 'the library never opened');
  }
  await pictureMade(lab);
  showTracker();
  studyNews.learnt = FOE;
  studyNews.learnings++;
  await lab.step(SHOW_FRAMES);
  settleAnimations();
  await lab.step(1);
}

/** The pop-up let fade as he leaves the library, and the tracker hidden. */
export async function closeLearnt(lab: Lab): Promise<void> {
  document.getElementById('study-track')?.classList.add('hidden');
  leaveRoom(true);
  await lab.step(FADE_FRAMES);
  document.getElementById('study-learnt')?.style.removeProperty('top');
}

/** The pop-up as it shows: inside the window, against its right edge, over nothing round it. */
function laidOut(state: string): Found {
  const box = boxOf('#study-learnt .sl-box');
  if (!box || !learntShown().shown) return { lines: [], problems: [`${state}: "Insight learnt" isn't shown`] };
  const lines = [`  "Insight learnt": ${box.width.toFixed(0)}x${box.height.toFixed(0)} px from ${box.left.toFixed(0)}, `
    + `${box.top.toFixed(0)}, ${(innerWidth - box.right).toFixed(1)} px off the right edge`];
  const problems: string[] = [];
  if (box.left < 0 || box.top < 0 || box.right > innerWidth + EDGE_SLACK || box.bottom > innerHeight) {
    problems.push(`${state}: the pop-up reaches past the window`);
  }
  if (Math.abs(innerWidth - box.right) > EDGE_SLACK) {
    problems.push(`${state}: the pop-up ${LEARNT_CANARY.name} by ${(innerWidth - box.right).toFixed(0)} px`);
  }
  for (const selector of AROUND) {
    const other = boxOf(selector);
    if (!other) continue;
    const over = box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom;
    if (over) problems.push(`${state}: the pop-up lies over ${selector}`);
  }
  return { lines, problems };
}

/** Its check; with the canary, again with it moved back to the middle of the screen. */
export async function learntChecked(lab: Lab, state: string, canary: boolean): Promise<Found> {
  const found = laidOut(state);
  if (!canary) return found;
  const toast = document.getElementById('study-learnt')!;
  Object.assign(toast.style, { right: 'auto', left: '50%', translate: '-50% 0' });
  await lab.step(1);
  const planted = laidOut(state);
  for (const name of ['right', 'left', 'translate']) toast.style.removeProperty(name);
  await lab.step(1);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}
