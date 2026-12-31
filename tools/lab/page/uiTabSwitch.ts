// `lab ui`'s `pauseTabSwitch`: the pause menu's tabs switched one after another, each tab's page read off the
// engine's canvas the frame it's switched to and again once nothing is left to paint, the two held alike. From play:
// "when clicking between sections... there is noticeable flicker". The pages are stacked, the ones not shown faded to
// nothing, and the kit painted no text not seen: a page first shown drew its first frame with its texts unmeasured,
// wrapped narrow and squeezed across their boxes (Settings' "Spell circle (1st person)" on four lines), 8 to 15% of
// its pixels apart from the frame after. Read with `lab.screen` it never shows: a picture waits for every text to be
// painted. The canary hides the page shown for its first frame, which must be read as a flicker.
import { boxOf, type Lab, type Pictured } from './lab';
import { canvasOf, readOpaque } from './pixels';
import { changedShare } from './rustPixels';
import { pauseTab, showPause, type PauseTab } from '../../../src/ui/menus';
import { labelsWaiting } from '../../../src/ui/kit/kitCounts';
// (as a namespace: an A/B's other tree may not have the plant, and a named import would stop the module loading)
import * as pauseSheet from '../../../src/ui/pauseSheet';

/** the problem the canary must raise */
export const TAB_SWITCH_CANARY = { name: 'flickers', what: 'a tab\'s page hidden its first frame' };

/** the tabs switched to in turn, from the Controls tab the menu opens on, each from the one before */
const SWITCHES: PauseTab[] = ['settings', 'performance', 'guide', 'controls', 'performance', 'controls'];
/** the most frames a page is given to settle, and the most of its pixels its first frame may differ by */
const SETTLE_MOST = 30;
const CHANGED_MOST = 0.005;

/** the first switch's page as its first frame drew it and settled, pictured */
const firstSwitch: ImageData[] = [];

/** The pages' cell as it's drawn on the engine's canvas, this frame. */
export function pagesNow(): ImageData {
  const cell = document.querySelector('#pause .pb-pages');
  if (!cell) throw new Error('pauseTabSwitch: the pause menu has no pages\' cell');
  const box = boxOf(cell);
  return readOpaque({ left: box.left, top: box.top, width: box.width, height: box.height });
}

/** Frames stepped until no text is left to paint (`labelsWaiting`), at most `SETTLE_MOST`; how many. */
export async function settle(lab: Lab): Promise<number> {
  let frames = 0;
  do {
    await lab.step(1);
    frames++;
  } while (labelsWaiting() && frames < SETTLE_MOST);
  await lab.step(2);
  return frames + 2;
}

/** One switch to `tab`: its page's first frame against its settled one, as the share of its pixels apart and whether
 *  any text waited to be painted then. With the canary, the shown page hidden that first frame. */
async function switchTo(lab: Lab, tab: PauseTab, canary: boolean): Promise<{ apart: number; waited: boolean }> {
  pauseTab(tab);
  const plant = (pauseSheet as { plantInPause?: typeof pauseSheet.plantInPause }).plantInPause;
  const unplant = canary ? plant?.([{ at: '#pause .pb-page:not(.off)', look: { opacity: 0 } }]) ?? null : null;
  await lab.step(1);
  const waited = labelsWaiting();
  const first = pagesNow();
  unplant?.();
  await settle(lab);
  const settled = pagesNow();
  if (!firstSwitch.length) firstSwitch.push(first, settled);
  return { apart: changedShare(first.data, settled.data), waited };
}

/** The pause menu opened on its Controls tab and settled. */
export async function openPauseTabs(lab: Lab): Promise<void> {
  firstSwitch.length = 0;
  showPause(true);
  pauseTab('controls');
  await settle(lab);
}

/** Close the menu after exercising tab changes. */
export function closePauseTabs(): void {
  pauseTab('controls');
  showPause(false);
}

/** Each switch's page drawn whole from its first frame: a line for each, a problem for each that flickers. */
export async function pauseTabsSwitched(lab: Lab, canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  let from: PauseTab = 'controls';
  for (const tab of SWITCHES) {
    const { apart, waited } = await switchTo(lab, tab, canary);
    const said = `${from} to ${tab}: its first frame ${(apart * 100).toFixed(2)}% apart from its settled one`
      + `${waited ? ', texts still to paint' : ''}`;
    lines.push(`  ${said}`);
    if (apart > CHANGED_MOST || waited) problems.push(`pauseTabSwitch: ${TAB_SWITCH_CANARY.name}: ${said}`);
    from = tab;
  }
  return { lines, problems };
}

/** The first switch's page, its first frame and settled. */
export async function firstSwitchPictured(): Promise<Pictured[]> {
  return firstSwitch.map((image, at) => ({
    label: at ? 'the first switch, settled' : 'the first switch, its first frame',
    tiles: [{ view: 'screen', png: canvasOf(image).toDataURL('image/png'), width: image.width, height: image.height }],
    notes: [],
  }));
}
