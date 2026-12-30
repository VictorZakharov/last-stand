// The guide's page on the screen (`src/ui/guide/turning.ts`): the pages likely to be clicked next are kept made beside
// it, each with its list and its controls, marked `off` and drawn by nobody. A check of what a player sees or clicks
// asks here.

import type { Lab } from './lab';
import type { Spot } from '../../../src/ui/guide/entries';
import * as guideSheet from '../../../src/ui/guide/guideSheet';
import { stillMaking } from '../../../src/ui/kit/drawn';

/** What turns the guide's pages, where the commit keeps them made (main's side of an A/B may not). */
export interface Turning {
  shownSpot(): Spot | null;
  askedSpot(): Spot | null;
  turnTo(spot: Spot): void;
  letGoOthers(): void;
  pagesHeld(): { place: string; px: number }[];
  mostHeld(screen: number): number;
  SHOW?: { whole: boolean };
}

/** The guide's turning, none on a commit that makes each page on its click. */
export const TURNING: Turning | undefined =
  Object.values(import.meta.glob<Turning>('../../../src/ui/guide/turning.ts', { eager: true }))[0];

/** the most frames a page is waited for */
const UP_FRAMES = 90;

/** the longest a frame may take while a page clicked is waited for (ms; from the owner: "our goal is <20ms"): it's made
 *  in few frames, each longer, where one made ahead of its click takes a little of many */
export const WAITED_FRAME_MS = 20;

/** Whether the page last clicked is the one shown: the last one stays up till it's made. */
export const pageUp = (): boolean => TURNING?.shownSpot() === TURNING?.askedSpot();

/** `frames` run, and more till the page last asked for is the one shown: it's put up whole, once it's made. */
export async function guideUp(lab: Lab, frames = 1): Promise<void> {
  await lab.step(frames);
  for (let more = 0; !pageUp(); more++) {
    if (more >= UP_FRAMES) throw new Error('lab: the guide never put up the page asked for');
    await lab.step(1);
    // (its steel names and its paintings load on the browser's own time)
    await window.__labClock.realFrame();
  }
}

/** Every element of the guide that `selector` names on the page shown. */
export const allInGuide = <E extends Element = HTMLElement>(selector: string): E[] =>
  [...document.querySelectorAll<E>(`#guide ${selector}`)].filter((each) => !each.closest('.off'));

/** The first element of the guide that `selector` names on the page shown, if it has one. */
export const inGuide = <E extends Element = HTMLElement>(selector: string): E | null =>
  allInGuide<E>(selector)[0] ?? null;

/** The words of the page shown. */
export const guideWords = (): string => inGuide('.gd-page')?.textContent?.trim() ?? '';

/** The visible header, list and page must all be laid out and painted. The global paint queue also includes
 *  other tabs being made off screen, even when clicking the tab that is already selected. */
export function pageReady(): boolean {
  if (!pageUp() || !guideWords()) return false;
  // On the older side of an A/B the guide builds only the visible page.
  if (!guideSheet.pageMade) return !stillMaking();
  return ['.gd-head', '.gd-entries', '.gd-page'].every((selector) => {
    const part = inGuide(selector);
    return !!part && guideSheet.pageMade(part);
  });
}
