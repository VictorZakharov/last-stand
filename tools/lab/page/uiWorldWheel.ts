// `lab ui`'s `worldWheel` state: the mouse's wheel over the world zooms the camera, with nothing open over it and
// after the pause menu has opened and closed. The kit lays a closed menu out unseen, at opacity 0, so its pages work
// their layout out before it opens (`prepareHidden`), and the engine placed every scroller for the wheel wherever it
// was laid out: the closed menu's What's new list, over the whole screen, took every turn of the wheel over the
// canvas from the boot on, and the camera never zoomed in the village, a run or the Trials (from play: "why I cannot
// zoom in anymore ?"). No check turned the wheel over the world, so it went unseen from #1557 till a player found it.
import { G } from '../../../src/state';
import { cameraTargetZoom, setZoom, viewMode } from '../../../src/core/renderer';
import { showPause } from '../../../src/ui/menus';
import { Panel } from '../../../src/ui/kit/panel';
import { scrolls } from '../../../src/ui/kit/scroll';
import type { Lab } from './lab';
import type { Found, Planted } from './uiKit';

/** the canary's plant: a list the engine scrolls left over the world, faint but drawn */
export const WHEEL_CANARY: Planted = {
  name: 'the wheel over the world zoomed nothing',
  what: 'a faint list the engine scrolls left over the whole screen',
};

/** a notch of the wheel toward the screen (css px), as a mouse sends it */
const NOTCH_IN = -100;
/** notches turned at each place */
const NOTCHES = 3;
/** frames for a notch to be read by the game's frame */
const NOTCH_FRAMES = 2;
/** frames for the pause menu to open or close, and the kit to lay it out unseen */
const MENU_FRAMES = 4;
/** the least share of the zoom three notches in must take off (each notch takes 1 - 1 / 1.12 of it, 11%) */
const LEAST_IN = 0.2;

/** Where the wheel is turned, as shares of the window: its middle, and the world left of the hero clear of the HUD. */
const PLACES: { name: string; x: number; y: number }[] = [
  { name: 'the middle', x: 0.5, y: 0.5 },
  { name: 'left of him', x: 0.3, y: 0.45 },
];

/** the zoom the state found, given back as it closes */
let zoomBefore = NaN;
/** the canary's list, taken away as the state closes */
let plant: Panel | null = null;

/** The village from above with the pause menu opened and closed, as a player's pause does, the menu then laid out
 *  unseen; `canary`: the faint list laid over the screen. */
export async function openWorldWheel(lab: Lab, canary: boolean): Promise<void> {
  if (G.arena.place !== 'village') throw new Error('lab: ui: the lobby is not in the village');
  await lab.useView('top');
  showPause(true);
  await lab.step(MENU_FRAMES);
  showPause(false);
  await lab.step(MENU_FRAMES);
  zoomBefore = cameraTargetZoom();
  if (canary) plant = faintList();
  await lab.step(MENU_FRAMES);
}

/** The zoom given back and the canary's list taken away. */
export function closeWorldWheel(): void {
  plant?.remove();
  plant = null;
  if (Number.isFinite(zoomBefore)) setZoom(zoomBefore);
}

/** A list the engine scrolls over the whole screen, drawn faint: rows taller than the screen inside it. */
function faintList(): Panel {
  const list = new Panel(null, { position: 'absolute', inset: [0, 0, 0, 0], direction: 'column' },
    { opacity: 0.02 }, 'ui');
  for (let row = 0; row < 40; row++) new Panel(list, { height: 60, shrink: 0 }, { fill: '#000' });
  scrolls(list);
  return list;
}

/** The wheel turned in at each place, the zoom read before and after, and put back between. */
export async function wheelZooms(lab: Lab): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  if (viewMode() !== 'top') problems.push(`worldWheel: the view is ${viewMode()}, not from above`);
  for (const place of PLACES) {
    setZoom(zoomBefore);
    await lab.step(NOTCH_FRAMES);
    const before = cameraTargetZoom();
    const at = { x: innerWidth * place.x, y: innerHeight * place.y };
    for (let notch = 0; notch < NOTCHES; notch++) {
      await lab.wheel(at, NOTCH_IN);
      await lab.step(NOTCH_FRAMES);
    }
    const after = cameraTargetZoom();
    lines.push(`worldWheel: ${NOTCHES} notches in at ${place.name}: zoom ${before.toFixed(3)} to ${after.toFixed(3)}`);
    if (after > before * (1 - LEAST_IN)) {
      problems.push(`worldWheel: ${WHEEL_CANARY.name} at ${place.name} (${before.toFixed(3)} to ${after.toFixed(3)})`);
    }
  }
  return { lines, problems };
}
