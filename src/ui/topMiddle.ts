// The top's middle of the screen, shared: what stands there while he does something (the choice after a wave, the
// watching bar, the study's tracker) keeps its place, and the small cards that come by themselves
// (`ui/toastSheet.ts`, `perf/consent.ts`) stand under it, and under each other. From `lab insights`: the prompt to send a performance report
// lay over the tracker in the library, and a click on Read or Stop went to the prompt.
import { cachedId, hasKept } from './domCache';
import { drawnAt } from './kit/press';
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
  'perf-ask'] as const;
export type TopCard = typeof TOP_CARDS[number];

/** The foot (css px) and a gap of the engine's drawing of the page's element `id` while it shows, else 0. */
export function footOf(id: string): number {
  const element = cachedId(id);
  const drawn = element && !hasKept(element, 'hidden') ? drawnAt(element) : null;
  return drawn ? drawn.y + drawn.h + UNDER_GAP : 0;
}

/** The foot and a gap of the study's tracker while he studies (css px), else 0. */
export const trackFoot = (): number => (TOP_MIDDLE.clearsTrack ? footOf('study-track') : 0);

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
