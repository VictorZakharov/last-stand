// PR 1333's tour seed. On that PR's preview the tour plays at once, on every load as a first visit: it starts by itself as
// soon as the village is up (after the hero selection screen, when that opens), whatever the tour cookie says, so a
// tester opens one link and watches it. `?tour=<stop>` begins at one stop (`open`, `home`, `hall`, `villagers`,
// `campfire`, `yard`, `thornwood`, `crypt`, `close`), and `?tour=0` turns the seed off for a load. Only on that PR's host, or in a dev build with
// `?pr1333Tour`; never in production. Bound by the lines marked "PR 1333" in `tour.ts`: to remove it, unbind those.
import { CLIPS } from '../data/tour';

const HOST = 'pr-1333.ls.wellscoped.dev';

/** Whether this page is PR 1333's preview (or a dev build asked to act as it). */
function onPr1333(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1333Tour');
}

/** What the seed asks of this load: the tour's time to begin at, or null for the seed off (not that PR's page, or `?tour=0`). */
export function seededTour(): { at: number } | null {
  if (!onPr1333()) return null;
  const asked = new URLSearchParams(location.search).get('tour');
  if (asked === '0') return null;
  const clip = CLIPS.find((c) => c.id === asked);
  return { at: clip ? clip.start : 0 };
}
