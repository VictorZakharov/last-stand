// `lab bagopen --canary`: the old ways of the bag's opening frame put back, each of which one of the measure's
// holds must catch (`bagOpen.ts`).
//
// - The stowed panels made `inert` as the bag moves, as `openPanels` once did. Verify the attribute mutations
//   at each of the four events, separately from how long Chrome takes to style the panels.
// - A class of the page's own written on the lobby's root (`#menu`) that no switch of its sheet reads, as `stowed`
//   was before it became one (`Rule.under`, `src/ui/kit/sheetReads.ts`): a whole follow starts at each event.
// - The minimap's column letting its pictures go while the bag hides it (`Panel.paintedUnshown` off), as it did:
//   its minimap and the tracker's lines painted again in the frame the bag shuts in the yard, over the ceiling of
//   pictures painted.
import { drawnFor } from '../../../src/ui/kit/press';
import { MINIMAP_ASIDE } from '../../../src/ui/minimapAside';
import type { Report } from './lab';
import { setPanelsInert } from './pageStyles';

/** a class of the page's own that no rule and no switch reads */
const PAGE_CLASS = 'lab-bagopen-canary';
/** the events of a run: the bag opened and shut, on the square and in the yard */
const EVENTS = 4;

/** What each plant must be caught by: a part of its problem's words, and at how many of the events at least. */
const CAUGHT_BY = [
  { plant: 'the stowed panels made inert', words: 'inert written on a stowed panel', least: EVENTS },
  { plant: 'a class written on the lobby\'s root', words: 'the whole bag was followed', least: EVENTS },
  { plant: 'the column\'s pictures let go while hidden', words: 'pictures painted', least: 1 },
];

/** The lobby's root. */
const menu = (): Element => document.querySelector('#menu')!;

/** The plants of an event: called as the bag is opened (`open`) or shut, after `openPanels`. */
export function plantOldWays(open: boolean): void {
  setPanelsInert(!open);
  menu().classList.toggle(PAGE_CLASS, open);
  // The tracker can be built after the test starts, when the hero enters the yard.
  drawnFor(document.querySelector('#training')!)?.paintedUnshown(false);
}

/** The minimap's column keeping its pictures painted while it's hidden (`kept`), or letting them go as it did. */
export function keepColumnPictures(kept: boolean): void {
  const column = drawnFor(document.querySelector('#minimap-wrap')!);
  if (!column) throw new Error('lab: bagopen: no panel is drawn for the minimap\'s column');
  // A wide screen now slides the column beside the bag. Exercise the old hide/show path.
  MINIMAP_ASIDE.under = !kept;
  column.paintedUnshown(kept);
}

/** The page as it was before the plants. */
export function unplantOldWays(): void {
  setPanelsInert(false);
  menu().classList.remove(PAGE_CLASS);
  drawnFor(document.querySelector('#training')!)?.paintedUnshown(true);
  keepColumnPictures(true);
}

/** The canary's report: each plant must have been caught by its hold. */
export function canaryReport(lines: string[], problems: string[]): Report {
  const text = [...lines];
  const missed: string[] = [];
  const slow = problems.filter(problem => problem.includes("the page's styles after its writes")).length;
  text.push(`the restyle exceeded its share at ${slow} of ${EVENTS} events`);
  for (const { plant, words, least } of CAUGHT_BY) {
    const caught = problems.filter((problem) => problem.includes(words)).length;
    text.push(`the canary (${plant}): caught at ${caught} of ${EVENTS} events (${least} at least)`);
    if (caught < least) missed.push(`the canary (${plant}) went unseen`);
  }
  return { text: text.join('\n'), problems: missed };
}
