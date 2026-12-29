// The top's middle of the screen, shared: what stands there while he does something (the choice after a wave, the
// watching bar, the study's tracker) keeps its place, and the small cards that come by themselves
// (`ui/toastSheet.ts`, `perf/consent.ts`) stand under it, and under each other. From `lab insights`: the prompt to send a performance report
// lay over the tracker in the library, and a click on Read or Stop went to the prompt.
import { G } from '../state';
import { cachedId, hasKept, idOpen } from './domCache';
import { drawnAt, shownBox } from './kit/press';
import { shownIf } from './kit/shownOnPage';
import { uiScales } from './scale';

/** the gap a card keeps under what it's dropped below (css px) */
export const UNDER_GAP = 8;

/** a harness's planted faults: the cards stood with no heed of the tracker (`lab ui --states studyCards --canary`), or
 *  of each other (`--states cardsTogether --canary`) */
export const TOP_MIDDLE = { clearsTrack: true, clearsCards: true };

/** The small cards' page elements, the one that keeps its place first: each stands under those before it that show.
 *  The one asking the least comes last. (A slow boot's report prompt lay over the card saying the browser isn't saving,
 *  its Try again out of reach: `lab saverefused` on a loaded PC.) */
export const TOP_CARDS = ['full-prompt', 'duel-ask', 'update-toast', 'profiling', 'ch-arrival', 'cloud-toast',
  'beta-notice', 'perf-ask'] as const;
export type TopCard = typeof TOP_CARDS[number];

/** The foot (css px) and a gap of the engine's drawing of the page's element `id` while it shows, else 0. */
export function footOf(id: string): number {
  const element = cachedId(id);
  const drawn = element && !hasKept(element, 'hidden') ? drawnAt(element) : null;
  return drawn ? drawn.y + drawn.h + UNDER_GAP : 0;
}

/** The foot and a gap of the study's tracker while he studies (css px), else 0. */
export const trackFoot = (): number => (TOP_MIDDLE.clearsTrack ? footOf('study-track') : 0);

/** Whether the pause menu, the save slots or any other window of the game's is up. */
export const windowUp = (): boolean =>
  G.menuOpen || idOpen('saves') || document.querySelector('.modal:not(.hidden)') !== null;

/** Below the minimap (css px) where a card `width` css px wide, centred at the top, would reach it (an upright phone's
 *  window is too narrow for both side by side), else 0. */
export function underMinimap(width: number): number {
  const minimap = cachedId('minimap-wrap');
  const drawn = minimap ? drawnAt(minimap) : null;
  if (!drawn || !drawn.w || !drawn.h) return 0;
  const wide = Math.min(width, innerWidth - 24);
  const left = (innerWidth - wide) / 2;
  const reaches = drawn.x < left + wide + UNDER_GAP && drawn.x + drawn.w > left - UNDER_GAP;
  return reaches ? drawn.y + drawn.h + UNDER_GAP : 0;
}

/** The widest a card centred at the top may be to stand clear of the minimap (css px), Infinity with none drawn. */
export function besideMinimap(): number {
  const minimap = cachedId('minimap-wrap');
  const drawn = minimap ? drawnAt(minimap) : null;
  return drawn?.w && drawn.h ? Math.max(0, 2 * Math.floor(drawn.x - UNDER_GAP - innerWidth / 2)) : Infinity;
}

/** Below the village's touch buttons (Use, Bag, Map; css px) while they show, else 0: wherever a card stands, as Use
 *  comes and goes at their left as he walks, and a card that made way for it alone would jump. */
export function underTouchRow(): number {
  const row = cachedId('touch-village');
  if (!row || !shownIf(row)) return 0;
  const box = shownBox(row);
  return box.height >= 1 ? box.bottom + UNDER_GAP : 0;
}

/** The foot and a gap of the lowest card that `card` stands under (css px), else 0. */
export function cardsFoot(card: TopCard): number {
  if (!TOP_MIDDLE.clearsCards) return 0;
  let foot = 0;
  for (const other of TOP_CARDS) {
    if (other === card) break;
    // (a duel's ask stood in the rack's card is that card's: `ui/pvpMenu.ts`)
    if (cachedId(other)?.parentElement === document.body) foot = Math.max(foot, footOf(other));
  }
  return foot;
}

/** `card`'s top `top` px down (of the UI's scale), or under the study's tracker and the cards it gives way to while
 *  they show: read each frame. */
export const underOthers = (card: TopCard, top: number) => (): number =>
  Math.max(top, Math.round(Math.max(trackFoot(), cardsFoot(card))) / uiScales.ui);
