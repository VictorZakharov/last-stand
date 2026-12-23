// `lab ui`'s `villageMapResized`: the village's map open as the window changes size, as going full screen with it up
// changes it. The sheet follows the window in the frame it changes, but the page is told the new UI scale only once
// the size has stood (`styleScales` in `src/ui/scale.ts`), and the map's names are drawn where the page lays them out,
// so the game lays them again then (`laidAtScale` in `src/ui/villageMap.ts`): left as the old scale had them, a name
// spills out of its label and points up to 56 px off its place. The names are read on a smaller window and again on
// the first one. The canary tells the page a scale no frame then follows.
import { setVillageMap } from '../../../src/ui/villageMap';
import { uiScales } from '../../../src/ui/scale';
import type { Lab, Screen } from './lab';
import type { Found } from './uiKit';
import { namesFound } from './uiVillageMap';
import { windowStands } from './windowStands';

/** the canary's problem, and what it plants */
export const VILLAGE_MAP_RESIZED_CANARY = {
  name: 'off its place', what: 'the page told a new scale and the names not laid again',
};
/** the window's share of the first one's size */
const SMALLER = 2 / 3;
/** frames for the map to unfold or fold */
const FOLD_FRAMES = 60;

let first: Screen | null = null;

/** The window put on `screen` with the map open, and its frames run until the size has stood and the names are laid. */
async function resizedTo(lab: Lab, screen: Screen): Promise<void> {
  await lab.showOn(screen);
  await windowStands(lab);
}

/** The map laid flat. */
export async function openVillageMapResized(lab: Lab): Promise<void> {
  first = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  setVillageMap(true);
  await lab.step(FOLD_FRAMES);
}

/** The map put away, the window as it was. */
export async function closeVillageMapResized(lab: Lab): Promise<void> {
  setVillageMap(false);
  if (first && (innerWidth !== first.width || innerHeight !== first.height)) await lab.showOn(first);
  await lab.step(FOLD_FRAMES);
}

/** The names read on a window of `SMALLER` the size and on the first one again. */
async function readBothWays(lab: Lab, big: Screen): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const small = { ...big, width: Math.round(big.width * SMALLER), height: Math.round(big.height * SMALLER) };
  for (const screen of [small, big]) {
    const before = uiScales.ui;
    await resizedTo(lab, screen);
    const where = `the window changed to ${screen.width}x${screen.height}, the scale ${before} to ${uiScales.ui}`;
    if (before === uiScales.ui) found.problems.push(`${where}: the scale is the same, so nothing was measured`);
    const read = namesFound();
    found.lines.push(`  ${where}:`, ...read.lines);
    found.problems.push(...read.problems.map((problem) => `${problem} (${where})`));
  }
  return found;
}

/** The names read each way; with the canary, again with the page told the smaller window's scale and no frame run. */
export async function villageMapResized(canary: boolean, lab: Lab): Promise<Found> {
  const big = first!;
  const found = await readBothWays(lab, big);
  if (!canary) return found;
  const page = document.documentElement.style;
  const told = page.getPropertyValue('--ui');
  page.setProperty('--ui', String(uiScales.ui * SMALLER));
  try {
    return { lines: found.lines, problems: [...found.problems, ...namesFound().problems] };
  } finally {
    page.setProperty('--ui', told);
  }
}
