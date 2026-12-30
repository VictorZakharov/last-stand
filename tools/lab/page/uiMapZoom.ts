// `lab ui`'s `mapZoom`, `mapZoomTouch` and `castleMapZoom` states: the large map brought closer. From the owner: "its
// zoom in out with mouse wheel, our map is large now, would be very helpful". By the wheel, or two fingers drawn
// apart, as the browser gives them:
// - what lies under the pointer (or between the fingers) stays there, and the camera under the map isn't zoomed
//   with it;
// - it holds no more of the GPU's memory than its shapes take, and nothing put away (`mapMemory.ts`);
// - lying still or dragged it's shown as it was drawn once, the same pixels its shapes draw (`mapKept.ts`), and as the
//   lowest levels bring it closer a share of it is painted a frame (`mapPaced.ts`);
// - a drag moves the sheet as far as the pointer goes, and is no press: begun on a name and let go off it, it picks
//   nothing, sends him nowhere and leaves the map open; a name pressed after it is picked, and he's sent there;
// - the names lie clear of one another at every step on the way in;
// - by touch, it has the taps on it where it lies over the pause button, unseen under it;
// - put away while it's closer, it's folded from where it lies whole, and next opened it comes as close again about him
//   (`mapPutAway.ts`);
// - no frame of it is soft first, opened and brought closer, nor opened again, and it ends sharp (`mapSharp.ts`);
// - with motion reduced it's there at once.
// And indoors the rooms at the closest as fine as the sheet round them (`mapFloor.ts`).
// The canary reads the place beside the pointer, zooms the camera, sends the click a drag must not make, holds the
// shapes twice over, keeps nothing of it as it lies still and reads it a pixel aside, lays one name on another and the
// minimap's picture in the rooms, leaves him in his floor's picture, has the map open whole every time, and its place
// drawn once it lies flat.
import { roomHanded, roomReady } from '../../../src/game/roomsAhead';
import { G } from '../../../src/state';
import { cameraTargetBoom, cameraTargetZoom, holdZoom, zoomBy, zoomHeldTo } from '../../../src/core/renderer';
import { elementAt, GHOSTS } from '../../../src/ui/kit/forward';
import { placeMapHere } from '../../../src/ui/placeMinimap';
import { floorHere, placeSheetHere } from '../../../src/ui/placeSheets';
import { setVillageMap, villageMapOpen } from '../../../src/ui/villageMap';
import { forgetMapZoom, mapView } from '../../../src/ui/villageMapGestures';
import { boxOf, middleOf, realWait, type Lab, type PagePoint, type Pictured } from './lab';
import { apart, FOLD_FRAMES, OPEN_FRAMES, part, readPutAway, REST_FRAMES } from './mapPutAway';
import { readKept } from './mapKept';
import { readPaced, readSlowed } from './mapPaced';
import { readNoBlur, unnamed } from './mapSharp';
import { keepNow, type Finds } from './mapFinds';
import { COMES_MS, readNobody, readRooms } from './mapFloor';
import { heldShut, readHeldOpen } from './mapMemory';
import { readFolk } from './mapNobody';
import { mapPainted } from './mapPainted';
import { castleStands, goToCastleStand, leaveCastle } from './minimapCastleStands';
import type { Found } from './uiKit';
import { mouseBack, touchMode } from './uiTouch';

/** the canary's problems, and what each plants */
export const MAP_ZOOM_CANARIES = [
  { name: 'slid under the pointer', what: 'the place beside the pointer read' },
  { name: 'the camera went with it', what: 'the camera zoomed' },
  { name: 'closed by a drag', what: 'the click after a drag let through' },
  { name: 'lies over', what: 'one name laid on another' },
  { name: 'over its budget', what: 'its shapes held twice over' },
  { name: 'every frame', what: 'nothing of it kept' },
  { name: 'isn\'t as its shapes draw it', what: 'the picture read a pixel aside' },
  { name: 'drawn from its shapes in a frame', what: 'brought closer, painted by no share' },
  { name: 'not as close as it was', what: 'how close it was forgotten' },
  { name: 'seen soft first', what: 'its place drawn once it lies flat' },
];
/** and in the keep */
export const MAP_ZOOM_CASTLE_CANARIES = [
  ...MAP_ZOOM_CANARIES, { name: 'its rooms no sharper', what: 'the minimap\'s picture laid in them' },
  { name: 'in his floor\'s picture', what: 'the heroes left in it' },
  { name: 'folk in its floor\'s picture', what: 'the castle\'s folk left in it' },
];
/** and by touch */
export const MAP_ZOOM_TOUCH_CANARIES = [
  ...MAP_ZOOM_CANARIES, { name: 'pressed the pause button', what: 'the touch buttons left over it' },
];
/** where on the sheet it's brought closer (shares of it), well off its middle */
const SPOT = { x: 0.36, y: 0.42 };
/** the drag that brings the keep's stair down into the window (shares of its height) */
const STAIR_DRAG = { from: 0.55, to: 0.95 };
/** the wheel's turns that bring it near its closest (px each, and how many), and the frames each is given */
const TURN = -120, TURNS = 5, TURN_FRAMES = 8;
/** the least closer the turns bring it */
const CLOSER_LEAST = 2;
/** how far what's under the pointer may go, and the sheet from the pointer that drags it (css px) */
const SLID_MOST = 1.5;
/** how far it's dragged (css px), and in how many moves */
const DRAG = { x: -90, y: 60, moves: 6 };
/** how long after a finger's drag Chrome makes a tap a click again (ms, the browser's own: half a second and more) */
const AFTER_FLICK_MS = 700;
/** how long the keep has to be built ahead of him in the ward (ms, the browser's own) */
const KEEP_MS = 40_000;
/** two fingers' gap as they're put down and as they end (css px), and the moves between */
const FINGERS = { from: 60, to: 150, moves: 9 };
/** how far beside the pointer the canary reads (css px) */
const BESIDE = 60;

const lines: string[] = [];
const problems: string[] = [];
const pictures: Pictured[] = [];
const finds: Finds = { lines, problems, pictures };

/** What of the sheet lies at `at`, shares of it. */
function placeAt(at: PagePoint): PagePoint {
  const sheet = boxOf(part('.vm-sheet'));
  return { x: (at.x - sheet.left) / sheet.width, y: (at.y - sheet.top) / sheet.height };
}

/** Where `place` of the sheet lies in the window (css px). */
function whereIs(place: PagePoint): PagePoint {
  const sheet = boxOf(part('.vm-sheet'));
  return { x: sheet.left + place.x * sheet.width, y: sheet.top + place.y * sheet.height };
}

const rounded = ({ x, y }: PagePoint): PagePoint => ({ x: Math.round(x), y: Math.round(y) });

/** The map unfolded, its place on it. */
async function unfolded(lab: Lab): Promise<void> {
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  await mapPainted(lab, COMES_MS);
}

/** The names shown that lie over one another. */
function namesOver(when: string): void {
  const shown = [...document.querySelectorAll<HTMLElement>('#vmap .vm-name:not([hidden])')]
    .map((name) => ({ said: name.textContent, box: boxOf(name) }));
  shown.forEach(({ said, box }, nth) => {
    for (const other of shown.slice(nth + 1)) {
      const clear = box.left >= other.box.right || other.box.left >= box.right
        || box.top >= other.box.bottom || other.box.top >= box.bottom;
      if (!clear) problems.push(`mapZoom: ${when}: "${said}" lies over "${other.said}"`);
    }
  });
}

/** Brought closer about `at` by the wheel, the names read on the way. */
async function wheelIn(lab: Lab, at: PagePoint, name: string): Promise<void> {
  for (let turn = 0; turn < TURNS; turn++) {
    // (the lab's wheel is turned in the screen's px, and no notch of a mouse's is said with it: at 200% each went half
    // as far)
    await lab.wheel(at, TURN * devicePixelRatio);
    await lab.step(TURN_FRAMES);
    namesOver(`${name}, ${mapView().zoom.toFixed(2)} times closer`);
  }
  await lab.step(REST_FRAMES);
}

/** Brought closer by two fingers drawn apart about `at`. */
async function pinchIn(lab: Lab, at: PagePoint, name: string): Promise<void> {
  const finger = (gap: number, side: number): PagePoint => ({ x: at.x + side * gap, y: at.y });
  await lab.touchDown(finger(FINGERS.from, -1), 0);
  await lab.touchDown(finger(FINGERS.from, 1), 1);
  for (let move = 1; move <= FINGERS.moves; move++) {
    const gap = Math.round(FINGERS.from + ((FINGERS.to - FINGERS.from) * move) / FINGERS.moves);
    await lab.touchMove(finger(gap, -1), 0);
    await lab.touchMove(finger(gap, 1), 1);
    await lab.step(1);
    namesOver(`${name}, ${mapView().zoom.toFixed(2)} times closer`);
  }
  await lab.touchUp(1);
  await lab.touchUp(0);
  await lab.step(REST_FRAMES);
}

/** A name of the map well inside the window, clear of its tools. */
function nameInside(): HTMLElement | undefined {
  const middle = { x: innerWidth / 2, y: innerHeight * 0.55 };
  return [...document.querySelectorAll<HTMLElement>('#vmap .vm-name:not([hidden]):not([disabled])')]
    .sort((one, other) => apart(middleOf(one), middle) - apart(middleOf(other), middle))[0];
}

/** The sheet dragged from a name: how far it goes against the pointer, and nothing picked by it. */
async function readDrag(lab: Lab, name: string, touch: boolean, clicks: boolean): Promise<void> {
  const from = rounded(middleOf(nameInside()!));
  const place = placeAt(from);
  const at = (move: number): PagePoint =>
    rounded({ x: from.x + (DRAG.x * move) / DRAG.moves, y: from.y + (DRAG.y * move) / DRAG.moves });
  await (touch ? lab.touchDown(from) : lab.mouseDown(from));
  for (let move = 1; move <= DRAG.moves; move++) {
    await (touch ? lab.touchMove(at(move)) : lab.mouseTo(at(move)));
    await lab.step(1);
  }
  const off = apart(whereIs(place), at(DRAG.moves));
  await (touch ? lab.touchUp() : lab.mouseUp(at(DRAG.moves)));
  await lab.step(2);
  if (clicks) document.getElementById('vmap')!.click();
  await lab.step(2);
  lines.push(`  ${name}: dragged ${apart(from, at(DRAG.moves)).toFixed(0)} px, the sheet ${off.toFixed(1)} px from `
    + 'the pointer');
  if (off > SLID_MOST) problems.push(`mapZoom: ${name}: dragged, the sheet ${off.toFixed(1)} px from the pointer`);
  if (!villageMapOpen()) problems.push(`mapZoom: ${name}: closed by a drag`);
  if (G.player.walkTo) problems.push(`mapZoom: ${name}: a drag sent him walking`);
}

/** The names `put` on again, and drawn where they are. */
async function namedAgain(lab: Lab, put: () => void): Promise<void> {
  put();
  await lab.step(2);
}

/** The pause button under it, which it's drawn over once it's closer: a finger there is the map's. Well after the drag
 *  (`AFTER_FLICK_MS`), and with the browser's own click, which the button answers to: tapped at once Chrome gave none,
 *  and the button left over the map was never caught. With no name of the map's over it: one that came to lie there was
 *  what the finger found, and the canary's was never read. */
async function readCovered(lab: Lab, name: string, plant: boolean): Promise<void> {
  const [button, menu] = ['#btn-pause', '#pause'].map((id) => document.querySelector(id)!);
  const at = middleOf(button);
  const put = unnamed();
  await lab.step(1);
  const drawn = elementAt(at.x, at.y);
  if (!drawn?.closest('#vmap') || drawn.closest('button')) {
    lines.push(`  ${name}: the pause button isn't under it`);
    await namedAgain(lab, put);
    return;
  }
  GHOSTS.under = !plant;
  await realWait(AFTER_FLICK_MS);
  await lab.tap(at);
  await lab.step(2);
  GHOSTS.under = true;
  await namedAgain(lab, put);
  const paused = !menu.classList.contains('hidden');
  lines.push(`  ${name}: tapped over the pause button: ${paused ? 'paused' : 'the map\'s'}`);
  if (!paused) return;
  problems.push(`mapZoom: ${name}: a tap on it pressed the pause button under it`);
  await lab.press('Escape');
  await lab.step(2);
}

/** How near the camera is coming to: its zoom from above, and how far behind his shoulder. */
const cameraNear = (): string => `${cameraTargetZoom().toFixed(2)} and ${cameraTargetBoom().toFixed(2)} m`;

/** The camera under the map zoomed, as the wheel would in whichever view he has (the canary's); gives back what holds
 *  it to its place's zoom again. */
async function zoomCamera(lab: Lab): Promise<() => void> {
  const held = zoomHeldTo();
  // (let nearer first: a room may hold the camera at one zoom)
  holdZoom({ least: cameraTargetZoom() / 2, most: cameraTargetZoom() });
  const before = cameraNear();
  zoomBy(-2);
  if (cameraNear() === before) zoomBy(2);
  await lab.step(1);
  return () => holdZoom(held);
}

/** The map where he stands brought closer, read, dragged and put away. */
async function readZoom(lab: Lab, name: string, touch: boolean, plant = false): Promise<void> {
  G.player.walkTo = null;
  // (its place drawn, and its names painted, by a first opening: what's read is what it holds)
  await unfolded(lab);
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  const before = heldShut();
  await unfolded(lab);
  const at = rounded(whereIs(SPOT));
  const [place, camera] = [placeAt(at), cameraNear()];
  await (touch ? pinchIn(lab, at, name) : wheelIn(lab, at, name));
  const heldAgain = plant ? await zoomCamera(lab) : null;
  const near = cameraNear();
  heldAgain?.();
  const off = apart(whereIs(plant ? { x: place.x + BESIDE / innerWidth, y: place.y } : place), at);
  const closer = mapView().zoom;
  lines.push(`  ${name}: ${closer.toFixed(2)} times closer, the place under the pointer ${off.toFixed(1)} px from it, `
    + `the camera at ${near} from ${camera}`);
  if (closer < CLOSER_LEAST) problems.push(`mapZoom: ${name}: ${closer.toFixed(2)} times closer alone`);
  if (off > SLID_MOST) problems.push(`mapZoom: ${name}: slid under the pointer (${off.toFixed(1)} px)`);
  if (near !== camera) problems.push(`mapZoom: ${name}: the camera went with it`);
  if (plant) {
    const [one, other] = document.querySelectorAll<HTMLElement>('#vmap .vm-name:not([hidden])');
    const { left, top } = one.style, { className } = one;
    one.style.left = other.style.left;
    one.style.top = other.style.top;
    // (which side of its place it stands on)
    one.className = other.className;
    await lab.step(1);
    namesOver(name);
    // (put back: left there, the next state's canary laid a name where it already stood, and saw nothing)
    Object.assign(one.style, { left, top });
    one.className = className;
  }
  readHeldOpen(finds, name, before, plant);
  await readKept(lab, finds, name, plant);
  await readPaced(lab, finds, name, plant);
  await readSlowed(lab, finds, name, plant);
  await readDrag(lab, name, touch, plant);
  if (touch) await readCovered(lab, name, plant);
  await readPutAway(lab, finds, name, { touch, before, plant });
  if (placeSheetHere()?.indoors) await readIndoors(lab, name, plant);
  await readNoBlur(lab, finds, name, SPOT, plant);
}

/** The keep's great stair at the closest, drawn over his floor's picture: dragged down to, and pictured. */
async function pictureStair(lab: Lab, name: string): Promise<void> {
  const from = rounded({ x: innerWidth / 2, y: innerHeight * STAIR_DRAG.from });
  const to = rounded({ x: from.x, y: innerHeight * STAIR_DRAG.to });
  await lab.mouseDown(from);
  await lab.mouseTo(to);
  await lab.step(1);
  await lab.mouseUp(to);
  await lab.step(REST_FRAMES);
  keepNow(finds, `${name}, its stair`);
}

/** Brought closer once more in the keep: its rooms, nobody in them, and its stair. */
async function readIndoors(lab: Lab, name: string, plant: boolean): Promise<void> {
  const again = `${name}, again`;
  await unfolded(lab);
  await wheelIn(lab, rounded(whereIs(SPOT)), again);
  await readRooms(lab, finds, name, plant);
  // (his floor's picture is one way of taking any: read where he has room to be moved off)
  if (floorHere(placeMapHere()!) === 0) await readNobody(lab, finds, name, plant);
  const { line, problem } = readFolk(name, plant);
  lines.push(line);
  if (problem) problems.push(`mapZoom: ${problem}`);
  await pictureStair(lab, name);
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  forgetMapZoom();
}

/** With motion reduced: there in the turn's own frame. */
async function readAtOnce(lab: Lab, name: string): Promise<void> {
  await lab.reduceMotion(true);
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  await lab.wheel(rounded(whereIs(SPOT)), TURN);
  await lab.step(1);
  const first = mapView().zoom;
  await lab.step(REST_FRAMES);
  if (first === 1 || first !== mapView().zoom) problems.push(`mapZoom: ${name}: not at once with motion reduced`);
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  forgetMapZoom();
  await lab.reduceMotion(false);
}

async function begun(lab: Lab): Promise<void> {
  forgetMapZoom();
  lines.length = problems.length = pictures.length = 0;
  await lab.reduceMotion(false);
}

/** The village's map, by the mouse or by fingers. */
export async function readVillageZoom(lab: Lab, touch: boolean): Promise<void> {
  await begun(lab);
  if (touch) await touchMode(lab);
  await readZoom(lab, 'the village', touch);
  if (!touch) await readAtOnce(lab, 'the village');
}

/** In the ward, till the keep built ahead of him is there whole: come between what's held with the map put away and
 *  what it leaves behind, its rooms (13 to 20 MB) read as the map's. */
async function keepCome(lab: Lab, name: string): Promise<void> {
  const { realNow, realFrame } = window.__labClock, from = realNow();
  const there = (): boolean => G.arena.room !== 'castle' || roomReady('castleKeep') || roomHanded('castleKeep');
  while (!there() && realNow() - from < KEEP_MS) {
    await lab.step(1);
    await realFrame();
  }
  if (!there()) lines.push(`  ${name}: the keep not built ahead yet: its rooms may read as the map's`);
}

/** Highwarden's, in the ward and with each of the keep's lower floors laid in. */
export async function readCastleZoom(lab: Lab): Promise<void> {
  await begun(lab);
  // (the galleries' floor is pictured from over its own height; the hall last, where the canary's plants are read)
  for (const place of ['its ward by the arch', "the keep's galleries", "the keep's hall"]) {
    const name = `Highwarden, ${place}`;
    await goToCastleStand(lab, castleStands().find((stand) => stand.name === name)!);
    await keepCome(lab, name);
    await readZoom(lab, name, false);
  }
}

/** What was found, the canary's plants' too, read as the state itself is: by `touch`, or by the mouse. */
export const zoomsFound = (touch: boolean) => async (canary: boolean, lab: Lab): Promise<Found> => {
  if (canary) await readZoom(lab, 'planted', touch, true);
  return { lines, problems };
};
/** The map brought closer. */
export const zoomPictures = async (): Promise<Pictured[]> => pictures;

/** The map put away, him out of the castle, motion reduced again. */
export async function closeZooms(lab: Lab): Promise<void> {
  setVillageMap(false);
  leaveCastle();
  await mouseBack(lab);
  await lab.step(FOLD_FRAMES);
  await lab.reduceMotion(true);
}
