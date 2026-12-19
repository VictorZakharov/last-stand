// A screen's root shown or hidden by a measure as the game shows it: through `showId` (`src/ui/domCache.ts`), which
// keeps whether each root shows in JavaScript (#1568). Written to the page's class instead, the game's kept answer
// is stale till its observer reads the write, and a dev build says so as a page error.
import * as domCache from '../../../src/ui/domCache';

/** the module as an older commit may have it (an A/B's other side): without `setIdClass` */
const kept = domCache as Partial<typeof domCache>;

/** The static root `#id` shown or hidden, as the game's own screens do it. */
export function showRoot(id: string, on: boolean): void {
  setRootClass(id, 'hidden', !on);
}

/** A class of the static root `#id` set or taken off, as the game writes the classes it keeps (`setIdClass`). */
export function setRootClass(id: string, name: string, on: boolean): void {
  if (kept.setIdClass) {
    kept.setIdClass(id, name, on);
    return;
  }
  document.getElementById(id)?.classList.toggle(name, on);
}
