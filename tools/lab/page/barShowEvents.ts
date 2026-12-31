// `lab barshow`'s events (`barShow.ts` watches each): what shows the bottom bar anew, on which screens, and the
// canary's plants with the event each must be caught at.
import { openPanels } from '../../../src/ui/menus';
import type { Lab, Pictured, Report, Screen } from './lab';

// 1920 by 1080 fullscreen and the reported 1920 by 912 window, both at 125% display scaling.
export const FULL: Screen = { width: 1536, height: 864, ratio: 1.25 };
/** Window dimensions for the bottom bar checks. */
export const WINDOW: Screen = { ...FULL, height: 730 };
/** the frames stepped for the bar to settle before an event */
export const SETTLE = 6;

/** Something that shows the bar anew, and what does it. */
export interface BarEvent { name: string; act: () => Promise<void> | void }

/** The bag opened by I on the square, where it brings the bar: the bar's first show on the page, and again (shut
 *  there the bar is gone, so nothing of it is read). */
export function squareEvents(lab: Lab): BarEvent[] {
  const again = async (): Promise<void> => {
    openPanels(null);
    await lab.step(SETTLE);
    openPanels('inventory');
  };
  return [
    { name: 'the bar first shown (the bag opened on the square)', act: () => openPanels('inventory') },
    { name: 'the bar shown again (the bag shut and opened on the square)', act: again },
  ];
}

/** The window gone full screen and back with the bag open, where the bar stands in the room the bag's panel
 *  leaves: first in the frame the bag opens (the page goes full screen by itself at a player's first gesture,
 *  `ui/autoFullScreen.ts`: where that is the key I, the bar first shows in the frame the window's size changes). */
export function bagScreenEvents(lab: Lab): BarEvent[] {
  const withFullScreen = async (): Promise<void> => {
    openPanels(null);
    await lab.step(SETTLE);
    await lab.showOn(FULL);
    openPanels('inventory');
  };
  return [
    { name: 'the bar shown as the window goes full screen (I a visit\'s first key)', act: withFullScreen },
    { name: 'full screen left with the bag open', act: () => lab.showOn(WINDOW) },
    { name: 'full screen entered with the bag open', act: () => lab.showOn(FULL) },
  ];
}

/** The bag opened and shut by I in the yard, where the bar shows without it, cold and again. */
export function bagEvents(): BarEvent[] {
  const bag = (open: boolean) => () => openPanels(open ? 'inventory' : null);
  return [
    { name: 'the bag opened in the yard, cold', act: bag(true) },
    { name: 'the bag shut in the yard, cold', act: bag(false) },
    { name: 'the bag opened in the yard again', act: bag(true) },
    { name: 'the bag shut in the yard again', act: bag(false) },
  ];
}

/** The bag opened and shut by I in the yard in full screen. There the bars stand at two widths, the window's own
 *  and a narrower one beside the open bag, so the bag changes which are shown; in the reported window (`WINDOW`,
 *  short and wide) both are 300 px of the HUD, and the yard's events there change no bar. */
export function fullBagEvents(): BarEvent[] {
  const bag = (open: boolean) => () => openPanels(open ? 'inventory' : null);
  return [
    { name: 'the bag opened in the yard, in full screen (the bars narrowed)', act: bag(true) },
    { name: 'the bag shut in the yard, in full screen (the bars widened)', act: bag(false) },
  ];
}

/** The window gone full screen and back, cold and again. */
export function screenEvents(lab: Lab): BarEvent[] {
  const size = (screen: Screen) => () => lab.showOn(screen);
  return [
    { name: 'full screen entered, cold', act: size(FULL) },
    { name: 'full screen left, cold', act: size(WINDOW) },
    { name: 'full screen entered again', act: size(FULL) },
    { name: 'full screen left again', act: size(WINDOW) },
  ];
}

/** the canary's plants: what each is, and the event that must be read as redrawn under it (planted over its own
 *  events alone: a few paints a frame redraws a change of the screen too, whatever pieces are kept) */
const PLANTS = [
  { what: 'the bar made as it first shows, a few paints a frame', event: 'the bar first shown', says: 'still apart' },
  // (the first show finds the bar made before the plant; shut, the plant takes it away, and it's made as it shows)
  { what: 'the bar made only as it shows', event: 'the bar shown again', says: 'made, not shown' },
  // (the bag's opening finds the narrow bars made before the plant, which then takes the wide ones away)
  { what: 'the bars kept at one width alone', event: 'the bag shut in the yard, in full', says: 'made, not shown' },
  {
    what: 'the bag\'s room read as the old window left it',
    event: 'full screen entered with the bag open',
    says: 'still apart',
  },
  { what: 'a canvas read back each frame', event: 'the bag opened in the yard, cold', says: 'read back' },
  {
    what: 'one set of the bar\'s pieces kept, none made ahead',
    event: 'full screen entered, cold',
    says: 'still apart',
  },
];

/** The canary's report: every planted fault must be among the problems found, each pictured as it was read. */
export function canaryReport(lines: string[], problems: string[], moments: Pictured[]): Report {
  const caught = (plant: typeof PLANTS[number]) => (problem: string): boolean => {
    return problem.startsWith(plant.event) && problem.includes(plant.says);
  };
  const missed = PLANTS.filter((plant) => !problems.some(caught(plant)));
  lines.push(`canaries: ${PLANTS.length - missed.length} of ${PLANTS.length} caught`);
  const unseen = missed.map((plant) => `canary: ${plant.what} went unseen`);
  return { text: lines.join('\n'), problems: unseen, moments };
}
