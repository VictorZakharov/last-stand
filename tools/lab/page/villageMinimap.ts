// tools/lab village `minimapOut`: the village's minimap as the fights have it, the training's tracker in its column.
// From play: "move training checklist to the right below minimap, and yes, we need a minimap in wardenhollow too".
// It reads what the page shows: the minimap's canvas (the hero's arrow where the hero is, as the camera has it turned,
// at two spots) and the boxes of the minimap and the tracker; out on the square and in the yard, with the bottom bar in
// the yard alone, and beside the inventory's panel or put away with it, never over it; the
// camera turned, each house walked into drawn upright on the
// canvas, its roof to the top (from play: "lets always orient icons north, house icons I mean"). Its canary reads the
// arrow half a turn off, sets the tracker over the minimap (where the engine draws it: `kitPlant.ts`) and reads the
// houses as turned with the camera, and names each of the three that went unseen.
import { plantLayout } from './kitPlant';
import { boxOf, type Lab, type Pictured } from './lab';
import { roomForMinimap } from './minimapBesideBag';
import { drawnCanvas } from './pixels';
import { G } from '../../../src/state';
import { cameraYaw, frameRect, turnBy } from '../../../src/core/renderer';
import { HOUSES, ROOM_IDS } from '../../../src/data/houses';
import { COTTAGES } from '../../../src/data/village';
import { restartTraining, skipTraining } from '../../../src/game/training';
import { openPanels } from '../../../src/ui/menus';
import { minimapDrawn } from '../../../src/ui/minimapColumn';
import { shownOnPage } from '../../../src/ui/kit/shownOnPage';
import { villageMinimapScale } from '../../../src/ui/villageMinimap';

/** The minimap's zoom, where the commit has it (an A/B's other side may have none). */
interface Zoom { ACROSS: number; setMinimapAcross(metres: number): void }
const ZOOM = Object.values(import.meta.glob<Zoom>('../../../src/ui/minimapZoom.ts', { eager: true }))[0];

/** the minimap's canvas across (px) */
const WIDTH = 200;
/** how far round where the hero's arrow should be its colour is looked for (px of the canvas) */
const ARROW_NEAR = 3;
/** how much green over red and blue says a pixel is the hero's arrow (#6dffb0) */
const ARROW_GREEN = 60;
/** the least share of the canvas the village must cover */
const LEAST_DRAWN = 0.15;
/** the most the tracker may stand under the minimap, in the minimap's own widths */
const MOST_BELOW = 0.2;
/** frames for a change of the minimap's or the panels' to show */
const SHOW_FRAMES = 15;
/** how far the camera is turned to read the houses on the minimap (rad): far from any quarter turn */
const HOUSE_TURN = 1;
/** half a house mark's width (px of the canvas: ui/villageMinimap.ts's `HOUSE_MARK`) */
const HOUSE_HALF = 4.5;
/** where a house mark's pixels are its colour (true) or not (false), in its own frame, roof up, in half widths: the
 *  apex's column and the block's lower corners in it, the air either side of the roof's peak out of it */
const HOUSE_SAMPLES: readonly [number, number, boolean][] = [
  [0, -0.5, true], [-0.53, 0.55, true], [0.53, 0.55, true], [-0.6, -0.75, false], [0.6, -0.75, false],
];

/** What a measure asks of the village's walking: the hero stood at a spot and the frames run. */
export type Stand = (spot: [number, number]) => Promise<void>;

/** What this check found, as the village's checks say it. */
export interface MinimapChecked {
  lines: string[];
  problems: string[];
  caught: boolean | null;
  moments: Pictured[];
}

/** Whether `selector`'s element shows, as the kit that draws it asks (a mirror the kit put away has a box on the
 *  page still, which `checkVisibility` alone lets by). */
function shows(selector: string): boolean {
  return shownOnPage(document.querySelector<HTMLElement>(selector)!);
}

/** The minimap and the tracker with the inventory open: beside its panel where the minimap has room there
 *  (src/ui/minimapAside.ts), put away otherwise, never over it; each fault said. */
function besideInventory(): string[] {
  const panel = document.querySelector('.menu-right');
  if (!panel) return ['the inventory\'s panel isn\'t on the page'];
  const left = boxOf(panel).left;
  const room = roomForMinimap();
  const problems: string[] = [];
  for (const selector of ['#minimap', '#training']) {
    if (!shows(selector)) continue;
    const over = Math.round(boxOf(document.querySelector(selector)!).right - left);
    if (!room) problems.push(`${selector} shows with the inventory, no room beside its panel`);
    else if (over > 0) problems.push(`${selector} lies ${over} px over the inventory`);
  }
  return problems;
}

/** The GPU minimap's rendered inner pixels resampled to canonical `WIDTH x WIDTH` coordinates. */
function minimapPixels(): ImageData {
  const drawn = minimapDrawn();
  if (!drawn) return new ImageData(WIDTH, WIDTH);
  const frame = frameRect();
  const ratio = frame.width / innerWidth;
  const { box, bezel } = drawn;
  const sx = frame.left + (box.x + bezel) * ratio;
  const sy = frame.top + (box.y + bezel) * ratio;
  const sw = (box.w - 2 * bezel) * ratio;
  const sh = (box.h - 2 * bezel) * ratio;
  const copy = document.createElement('canvas');
  copy.width = WIDTH;
  copy.height = WIDTH;
  const ctx = copy.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(drawnCanvas(), sx, sy, sw, sh, 0, 0, WIDTH, WIDTH);
  const image = ctx.getImageData(0, 0, WIDTH, WIDTH);
  for (let k = 3; k < image.data.length; k += 4) image.data[k] = 255;
  return image;
}

/** Whether (x, y) of the canvas has the arrow's green near it. */
function arrowAt(pixels: ImageData, x: number, y: number): boolean {
  for (let v = Math.round(y) - ARROW_NEAR; v <= y + ARROW_NEAR; v++) {
    for (let u = Math.round(x) - ARROW_NEAR; u <= x + ARROW_NEAR; u++) {
      if (u < 0 || v < 0 || u >= pixels.width || v >= pixels.height) continue;
      const at = (v * pixels.width + u) * 4;
      const [red, green, blue] = [pixels.data[at], pixels.data[at + 1], pixels.data[at + 2]];
      if (green - red > ARROW_GREEN && green > blue && pixels.data[at + 3] > 200) return true;
    }
  }
  return false;
}

/** Where the village's (x, z) should show on the canvas, the camera's turn `extra` radians off. */
function onCanvas(worldX: number, worldZ: number, extra: number): [number, number] {
  const scale = villageMinimapScale(WIDTH);
  const x = worldX * scale;
  const z = worldZ * scale;
  const yaw = cameraYaw() + extra;
  return [WIDTH / 2 + x * Math.cos(yaw) - z * Math.sin(yaw), WIDTH / 2 + x * Math.sin(yaw) + z * Math.cos(yaw)];
}

/** Where the hero should show on the canvas, the camera's turn `extra` radians off. */
function heroOnCanvas(extra: number): [number, number] {
  return onCanvas(G.player.pos.x, G.player.pos.z, extra);
}

/** The canvas's pixel the point (x, y) falls in (pixel i covers i to i + 1), as "r,g,b". */
function colourAt(pixels: ImageData, x: number, y: number): string {
  const at = (Math.floor(y) * pixels.width + Math.floor(x)) * 4;
  return [pixels.data[at], pixels.data[at + 1], pixels.data[at + 2]].join(',');
}

/** Whether the canvas's pixel at (x, y) is a house mark's gold (#e8c878). */
function goldAt(pixels: ImageData, x: number, y: number): boolean {
  const [red, green, blue] = colourAt(pixels, x, y).split(',').map(Number);
  return red > 190 && green > 150 && red - blue > 60;
}

/** The houses the minimap marks: each walked into from the village. A room within another's (the living room, behind
 *  the house of records) has no mark of its own, as the game draws that one's house for both (`drawHouses` in
 *  ui/villageMinimap.ts): looked for at its own cottage, it was "no gold" on main from the day the house was one. */
const MARKED = ROOM_IDS.filter((id) => !HOUSES[id].within);

/** Each house marked whose mark doesn't stand on the canvas turned `tilt` radians (0: upright), by name, with
 *  the first of its samples that's wrong, where it is and its colour. */
function housesTilted(pixels: ImageData, tilt: number): string[] {
  const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
  const tilted: string[] = [];
  for (const id of MARKED) {
    // (the stone chamber stands under no cottage: no mark)
    if (HOUSES[id].cottage === undefined) continue;
    const cottage = COTTAGES[HOUSES[id].cottage];
    const [x, y] = onCanvas(cottage.x, cottage.z, 0);
    for (const [u, v, gold] of HOUSE_SAMPLES) {
      const [dx, dy] = [u * HOUSE_HALF, v * HOUSE_HALF];
      const [sampleX, sampleY] = [x + dx * cos - dy * sin, y + dx * sin + dy * cos];
      if (goldAt(pixels, sampleX, sampleY) === gold) continue;
      const where = `${sampleX.toFixed(1)}, ${sampleY.toFixed(1)}`;
      tilted.push(`${id} (${gold ? 'no gold' : 'gold'} at ${where}: ${colourAt(pixels, sampleX, sampleY)})`);
      break;
    }
  }
  return tilted;
}

/** The share of the minimap disk drawn above its dark well. */
function shareDrawn(pixels: ImageData): number {
  const half = pixels.width / 2;
  const r2 = (half - 4) * (half - 4);
  let inside = 0;
  let lit = 0;
  for (let y = 0; y < pixels.height; y++) {
    const dy = y + 0.5 - half;
    for (let x = 0; x < pixels.width; x++) {
      const dx = x + 0.5 - half;
      if (dx * dx + dy * dy > r2) continue;
      inside++;
      const at = (y * pixels.width + x) * 4;
      if (Math.max(pixels.data[at], pixels.data[at + 1], pixels.data[at + 2]) > 28) lit++;
    }
  }
  return inside ? lit / inside : 0;
}

/** The tracker against the minimap, as boxes: its problems. */
function trackerBelow(): string[] {
  // (where the engine draws them: the page's are out of sight, `ui/minimapColumn.ts`, `ui/trainingPanel.ts`)
  const map = boxOf(document.querySelector('#minimap')!);
  const tracker = boxOf(document.querySelector('#training')!);
  const problems: string[] = [];
  if (tracker.top < map.bottom) problems.push('the tracker lies over the minimap');
  if (tracker.top - map.bottom > map.width * MOST_BELOW) problems.push('the tracker stands far under the minimap');
  if (tracker.left < innerWidth / 2) problems.push('the tracker is on the left of the screen');
  if (tracker.right > innerWidth || tracker.bottom > innerHeight) problems.push('the tracker reaches past the window');
  return problems;
}

/** The canary's plant of the tracker: stood its own height and the minimap's up from its place, where the engine
 *  draws it (an inline style on the page's `#training`, out of sight since #973, moved nothing: the canary went
 *  unseen from then on). Whether the check then says it lies over the minimap; the plant is taken away. */
async function trackerPlantedOver(lab: Lab): Promise<boolean> {
  const tracker = document.querySelector<HTMLElement>('#training')!;
  const up = boxOf(tracker).height + boxOf(document.querySelector('#minimap')!).height;
  const unplant = await plantLayout(lab, tracker, { down: -up });
  const over = trackerBelow().some((problem) => problem.includes('over the minimap'));
  await unplant();
  return over;
}

/** The canary's plants that went unseen, each named. */
function plantsUnseen(seen: { wrongTurn: boolean; wrongPlace: boolean; housesTurned: boolean }): string[] {
  const unseen: string[] = [];
  if (!seen.wrongTurn) unseen.push('the arrow read half a turn off');
  if (!seen.wrongPlace) unseen.push('the tracker stood over the minimap');
  if (!seen.housesTurned) unseen.push('the houses read as turned with the camera');
  return unseen;
}

/** The arrow at the hero, the village drawn and the state's parts out as they should be: its problems. */
function atSpot(where: string, yardBar: boolean, extra = 0): string[] {
  const problems: string[] = [];
  if (!shows('#minimap')) problems.push(`${where}: the minimap isn't out`);
  if (shows('#bottombar') !== yardBar) problems.push(`${where}: the bottom bar ${yardBar ? 'is missing' : 'is out'}`);
  if (shows('.objectives') || shows('#spoils')) problems.push(`${where}: a run's objectives or spoils show`);
  const title = document.querySelector('.mm-title')!.textContent;
  if (title !== 'Wardenhollow') problems.push(`${where}: the minimap is titled "${title}"`);
  const pixels = minimapPixels();
  if (shareDrawn(pixels) < LEAST_DRAWN) problems.push(`${where}: the village isn't drawn on the minimap`);
  const [x, y] = heroOnCanvas(extra);
  if (!arrowAt(pixels, x, y)) problems.push(`${where}: no arrow where the hero is (${x.toFixed(0)}, ${y.toFixed(0)})`);
  return problems;
}

/** The minimap out in the village as a run has it, the tracker in its column. */
export async function minimapOut(
  lab: Lab,
  stand: Stand,
  yard: [number, number],
  canary: boolean,
): Promise<MinimapChecked> {
  restartTraining();
  // (the whole village, where the arrow and the houses' marks are read: the minimap opens zoomed in)
  ZOOM?.setMinimapAcross(Infinity);
  await stand([0, 9]);
  await lab.step(SHOW_FRAMES);
  const problems: string[] = [...atSpot('on the square', false), ...trackerBelow()];
  const onSquare = await lab.screen('the tracker over the square, its words over the world', []);
  const squareAt = heroOnCanvas(0).map((v) => v.toFixed(0)).join(', ');
  const wrongTurn = atSpot('on the square', false, Math.PI).some((problem) => problem.includes('no arrow'));
  const wrongPlace = canary && await trackerPlantedOver(lab);
  turnBy(HOUSE_TURN);
  await lab.step(SHOW_FRAMES);
  const turned = minimapPixels();
  const tilted = housesTilted(turned, 0);
  if (tilted.length) problems.push(`the camera turned, the minimap's houses ${tilted.join(', ')} aren't upright`);
  const housesTurned = housesTilted(turned, cameraYaw()).length > 0;
  const housesShot = await lab.screen(`the minimap turned ${HOUSE_TURN} rad, its houses upright`, [], '#minimap');
  turnBy(-HOUSE_TURN);
  await stand(yard);
  await lab.step(SHOW_FRAMES);
  problems.push(...atSpot('in the yard', true));
  const yardAt = heroOnCanvas(0).map((v) => v.toFixed(0)).join(', ');
  const inYard = await lab.screen('the tracker over the yard', []);
  openPanels('inventory');
  await lab.step(SHOW_FRAMES);
  problems.push(...besideInventory());
  openPanels(null);
  await lab.step(SHOW_FRAMES);
  if (!shows('#minimap')) problems.push('the minimap stayed away after the inventory');
  restartTraining();
  skipTraining();
  ZOOM?.setMinimapAcross(ZOOM.ACROSS);
  const lines = [`minimap: the hero's arrow at ${squareAt} on the square and ${yardAt} in the yard; `
    + `the tracker under it; the camera turned, ${MARKED.length - tilted.length} of ${MARKED.length} houses `
    + `upright; ${problems.length} problems`];
  const moments = canary ? [] : [onSquare, housesShot, inYard];
  const unseen = canary ? plantsUnseen({ wrongTurn, wrongPlace, housesTurned }) : [];
  if (unseen.length) lines.push(`canary: unseen: ${unseen.join('; ')}`);
  return { lines, problems: canary ? [] : problems, caught: canary ? unseen.length === 0 : null, moments };
}
