// `lab ui`'s `panesOver` state: the frame rate's overlay drawn over whatever window is open. From the owner, the large
// map lying over it: "FPS pane should overlay the map (and anything)". It stood in the HUD's layer, under every window.
// With the overlay in full and each window open in turn (the map, the pause menu, how to play, the guide, the save
// slots, Play together, the inventory):
// - the frame rate's digits, white: as many bright pixels in their box as with no window open;
// - under the mouse the overlay is itself, not the window under it: a click on it copies its report, and the map
//   brought closer isn't drawn along by a drag begun on it;
// - under a finger the window is: on a phone the overlay lies over its buttons.
// The canary puts the overlays' layer back under the windows'.
import { input } from '../../../src/core/input';
import { LAYERS, layer } from '../../../src/ui/kit/panel';
import { elementAt, windowAt } from '../../../src/ui/kit/forward';
import { hideHelp, openPanels, showHelp } from '../../../src/ui/menus';
import { setPerfHud } from '../../../src/ui/perfHud';
import { openSaves } from '../../../src/ui/saves';
import { setVillageMap } from '../../../src/ui/villageMap';
import { forgetMapZoom, MAP_ZOOM, mapView } from '../../../src/ui/villageMapGestures';
import { zoomedAbout } from '../../../src/ui/villageMapZoom';
import { boxOf, middleOf, type Lab, type Pictured } from './lab';
import { keepImage, type Finds } from './mapFinds';
import { readOpaque } from './pixels';
import { closeCoopDialog, openCoopDialog } from './uiCoop';
import { closeGuidePage, openGuideOn } from './uiGuidePages';
import { closePauseLobby, openPauseLobby } from './uiHour';
import type { Found } from './uiKit';

/** the canary's problem, and what it plants */
export const PANES_CANARY = { name: 'under the window', what: 'the overlays drawn under the windows' };

/** frames for a window to open or shut, and for one to come to rest */
const OPEN_FRAMES = 110, SETTLE_FRAMES = 6;
/** how light a pixel of the digits is (of 255), and the least of them left with a window open (a share: the rate
 *  changes) */
const LIGHT = 225, LEFT_LEAST = 0.5;
/** the map's zoom as it's dragged at (times), and how far (css px) */
const CLOSER = 2, DRAG = 120;

const finds: Finds = { lines: [], problems: [], pictures: [] };
const { lines, problems } = finds;

interface Opened { name: string; open(lab: Lab): unknown; close(lab: Lab): unknown }
const WINDOWS: Opened[] = [
  { name: 'the map', open: () => setVillageMap(true), close: () => setVillageMap(false) },
  { name: 'the pause menu', open: openPauseLobby, close: closePauseLobby },
  { name: 'how to play', open: () => showHelp(true), close: hideHelp },
  { name: 'the guide', open: (lab) => openGuideOn(lab, 'tips', 'loot'), close: closeGuidePage },
  { name: 'the save slots', open: () => openSaves(true), close: () => openSaves(false) },
  { name: 'Play together', open: openCoopDialog, close: closeCoopDialog },
  { name: 'the inventory', open: () => openPanels('inventory'), close: () => openPanels(null) },
];

const overlay = (): Element => document.querySelector('#perf')!;

/** The bright pixels of the frame rate's digits, and the window as drawn. */
function digitsNow(): { bright: number; image: ImageData } {
  const image = readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  const { left, top, width, height } = boxOf(overlay().querySelector('[data-p="fps"]')!);
  const share = image.width / innerWidth;
  let bright = 0;
  for (let y = Math.floor(top * share); y < (top + height) * share; y++) {
    for (let x = Math.floor(left * share); x < (left + width) * share; x++) {
      const at = (y * image.width + x) * 4;
      if (Math.min(image.data[at], image.data[at + 1], image.data[at + 2]) >= LIGHT) bright++;
    }
  }
  return { bright, image };
}

/** The overlay with `opened` open: its digits against `whole`, and whose a press on it is. */
async function readOver(lab: Lab, { name, open, close }: Opened, whole: number): Promise<void> {
  await open(lab);
  await lab.step(OPEN_FRAMES);
  const { bright, image } = digitsNow();
  const at = middleOf(overlay()), under = windowAt(at.x, at.y);
  const mouse = elementAt(at.x, at.y);
  const touch = input.touchMode;
  input.touchMode = true;
  const finger = elementAt(at.x, at.y);
  input.touchMode = touch;
  await close(lab);
  await lab.step(OPEN_FRAMES);
  const left = bright / Math.max(1, whole);
  lines.push(`  ${name}: ${(left * 100).toFixed(0)}% of the frame rate's digits as light as with no window open; `
    + `under them ${under ? `the window, the mouse on ${mouse ? 'it' : 'the overlay'}` : 'none of the window'}`);
  if (left < LEFT_LEAST) problems.push(`panesOver: ${name}: the frame rate's overlay is under the window`);
  if (under && mouse) problems.push(`panesOver: ${name}: a click on the overlay is the window's`);
  if (finger !== under) problems.push(`panesOver: ${name}: a finger on the overlay isn't the window's under it`);
  keepImage(finds, name, image);
}

/** The map brought closer, then a drag begun on the overlay, and a click on it. */
async function readPress(lab: Lab): Promise<void> {
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  MAP_ZOOM.held = zoomedAbout(mapView(), CLOSER, { x: 0.5, y: 0.5 });
  await lab.step(SETTLE_FRAMES);
  MAP_ZOOM.held = null;
  const was = mapView(), at = middleOf(overlay());
  await lab.mouseDown(at);
  await lab.mouseTo({ x: at.x + DRAG, y: at.y + DRAG });
  await lab.step(1);
  await lab.mouseUp({ x: at.x + DRAG, y: at.y + DRAG });
  await lab.step(SETTLE_FRAMES);
  const is = mapView();
  let copied = 0;
  const count = (): void => { copied++; };
  overlay().addEventListener('click', count);
  await lab.click(at);
  await lab.step(SETTLE_FRAMES);
  overlay().removeEventListener('click', count);
  const moved = Math.hypot(is.x - was.x, is.y - was.y);
  setVillageMap(false);
  await lab.step(OPEN_FRAMES);
  forgetMapZoom();
  lines.push(`  over the map ${CLOSER} times closer: a drag from the overlay moved the map ${moved.toFixed(3)} of its `
    + `size, a click on it copied its report ${copied} times`);
  if (moved > 0) problems.push('panesOver: a drag begun on the overlay moved the map under it');
  if (copied !== 1) problems.push(`panesOver: a click on the overlay over the map copied its report ${copied} times`);
}

/** Each window opened under the overlay, and the map brought closer under it. */
export async function openPanesOver(lab: Lab): Promise<void> {
  finds.lines.length = finds.problems.length = finds.pictures.length = 0;
  setPerfHud(true, false);
  await lab.step(OPEN_FRAMES);
  const whole = digitsNow().bright;
  lines.push(`  no window open: ${whole} light pixels in the frame rate's digits`);
  if (!whole) problems.push('panesOver: the overlay never showed');
  for (const opened of WINDOWS) await readOver(lab, opened, whole);
  await readPress(lab);
}

/** What was found; with the canary, the map read again over the overlays. */
export async function panesOverFound(canary: boolean, lab: Lab): Promise<Found> {
  if (canary) {
    const panes = layer(LAYERS.panes);
    const whole = digitsNow().bright;
    panes.moveBefore(layer(LAYERS.hud));
    await readOver(lab, { ...WINDOWS[0], name: 'the map, the overlays put under it' }, whole);
    panes.moveBefore(layer(LAYERS.drag));
  }
  return { lines, problems };
}

/** The pictures of each window with the overlay over it. */
export const panesOverPictures = async (): Promise<Pictured[]> => finds.pictures;

/** The overlay put away again. */
export function closePanesOver(): void {
  setPerfHud(false, false);
}
