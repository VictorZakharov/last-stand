// "Insight learnt": the pop-up as a study's last book is read (from Kenneth's play: "should be more clear when fully
// learned, maybe pop up saying completed"; game/study.ts `learnNow`). A card against the screen's right edge (from
// Kenneth: "right up against the right edge") that slides down under the study's tracker and the top right corner's
// minimap and buttons, as a friend's invite does (screens/invite): the foe's picture (the guide's own, as the
// scroll shelf's hover card shows it), "Insight learnt", the foe, its bonus and how long it lasts, and whether it's on
// (or left off, five being on), with a chime; held `LEARNT_FOR` with its time running down along its foot, then faded.
// A click or a tap puts it away sooner. Timed by the game's clock (held while it's paused, and the same in the lab),
// slid and faded by its transform and opacity alone, on a layer of its own.
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { INSIGHT_DEFS } from '../../../data/insights';
import type { EnemyId } from '../../../data/enemies';
import { known } from '../../../game/insights';
import { studyNews, studying } from '../../../game/study';
import { drawPortrait, portrait, portraitMade } from '../../guide/portraits';
import { foeName } from './foeNames';

/** how long it stays shown (s of the game's time), long enough to read its lines, and its fade (s: `.leaving`'s
 *  transition) */
export const LEARNT_FOR = 6.5;
const FADE_FOR = 0.6;
/** its gap under what stands over it at the screen's top (css px) */
const GAP = 10;
/** what stands over it at the screen's top, its top put under the lowest shown: the study's tracker, the crest, and
 *  what stands in the top right corner it's against (the minimap's column, the touch buttons by it) */
const UNDER = ['#study-track', '.menu-crest', '#minimap-wrap', '#training', '#touch-village', '#btn-pause', '#btn-full'];
/** its top with none of those shown (css px) */
const NO_TRACKER_TOP = 14;

/** a harness's record (`lab insights`): each foe it was shown for, in order; and a planted fault (the canary's:
 *  shown as every book is put back, not once as the last is read) */
export const learntSeen = { shown: [] as EnemyId[], plantEveryBook: false };

/** how many Insights it has been shown for (`studyNews.learnings` past it: one learnt since) */
let shownFor = 0;
/** the foe shown (null: none), when it was shown and when its fade began (G.time; -1: not yet) */
let foe: EnemyId | null = null;
let shownAt = -1;
let fadedAt = -1;
/** the canary's: the book it was last planted at */
let plantedAt = '';
/** its top as last written (css px) */
let placedTop = -1;

const box = (): HTMLElement | null => document.getElementById('study-learnt');

/** Whether the pop-up shows now (the lab reads it), and what it says. */
export function learntShown(): { shown: boolean; text: string } {
  const b = box();
  const shown = !!b && !b.classList.contains('hidden') && fadedAt < 0;
  return { shown, text: b?.textContent?.replace(/\s+/g, ' ').trim() ?? '' };
}

/** The element `selector` names, if it shows. */
function visible(selector: string): HTMLElement | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element || element.classList.contains('hidden')) return null;
  return element.checkVisibility({ opacityProperty: true, visibilityProperty: true }) ? element : null;
}

/** Its top: under the lowest of what stands over it. Written only as it changes. */
function place(b: HTMLElement): void {
  let top = 0;
  for (const selector of UNDER) {
    const element = visible(selector);
    if (element) top = Math.max(top, element.getBoundingClientRect().bottom);
  }
  const at = Math.round(top > 0 ? top + GAP : NO_TRACKER_TOP);
  if (at === placedTop) return;
  placedTop = at;
  b.style.top = `${at}px`;
}

/** Its words for `id`: the foe, its terms, and whether it's on. */
function write(b: HTMLElement, id: EnemyId): void {
  const def = INSIGHT_DEFS[id]!;
  const on = !!known(id)?.on;
  b.querySelector('.sl-foe')!.textContent = foeName(id);
  b.querySelector('.sl-terms')!.textContent = `+${Math.round(def.bonus * 100)}% damage against it, wearing off as you strike it`;
  const state = b.querySelector('.sl-state')!;
  state.textContent = on ? 'On now' : 'Left off: five are on. Swap one on the Insights tab.';
  state.classList.toggle('off', !on);
}

/** The foe's picture in it, once the guide has made it (its place kept, empty, till then). */
function picture(b: HTMLElement, id: EnemyId): void {
  const pic = b.querySelector<HTMLElement>('.sl-pic')!;
  const canvas = pic.querySelector('canvas')!;
  const made = portraitMade(id);
  pic.classList.toggle('waiting', !made);
  if (made) {
    drawPortrait(canvas, made);
    return;
  }
  void portrait(id).then((late) => {
    if (foe !== id || !late) return;
    drawPortrait(canvas, late);
    pic.classList.remove('waiting');
  });
}

/** Shown for `id`: written, placed, slid in with its chime. */
function show(b: HTMLElement, id: EnemyId): void {
  foe = id;
  shownAt = G.time;
  fadedAt = -1;
  learntSeen.shown.push(id);
  write(b, id);
  picture(b, id);
  b.classList.remove('hidden', 'leaving', 'in');
  b.style.setProperty('--sl-ms', `${LEARNT_FOR}s`);
  placedTop = -1;
  place(b);
  // (slid in from over its place once it's laid out there)
  void b.offsetWidth;
  b.classList.add('in');
  sfx.waveClear();
}

/** Its fade begun. */
function putAway(b: HTMLElement): void {
  if (b.classList.contains('hidden') || fadedAt >= 0) return;
  fadedAt = G.time;
  b.classList.add('leaving');
  b.classList.remove('in');
}

/** Hidden, its fade done. */
function gone(b: HTMLElement): void {
  b.classList.add('hidden');
  b.classList.remove('leaving');
  foe = null;
  shownAt = -1;
  fadedAt = -1;
}

/** Its frame (from the study's screen): shown once for each Insight learnt since, kept under the tracker, put away
 *  after its time or as he leaves the library. */
export function learntFrame(): void {
  const b = box();
  if (!b) return;
  if (studyNews.learnings > shownFor) {
    shownFor = studyNews.learnings;
    if (studyNews.learnt) show(b, studyNews.learnt);
  }
  const s = studying();
  if (learntSeen.plantEveryBook && s?.phase === 'put' && plantedAt !== `${s.foe}|${s.done}`) {
    plantedAt = `${s.foe}|${s.done}`;
    show(b, s.foe);
  }
  if (foe && (G.arena.room !== 'library' || G.time - shownAt >= LEARNT_FOR)) putAway(b);
  if (fadedAt >= 0 && G.time - fadedAt >= FADE_FOR) gone(b);
  if (foe) place(b);
}

/** Its click or tap: put away sooner (a press on it is its own, never the game's beneath it). */
export function initLearnt(): void {
  const b = box();
  if (!b) return;
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    putAway(b);
  });
}
