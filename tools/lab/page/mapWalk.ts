// `lab mapwalk`: the large map clicked as a player clicks it (from the owner: "make him walk when clicked on map
// rotating naturally towards where he's going, in 1st and 3rd person", "clicking on another level would autowalk there,
// and traverse floors if needed, without having to hold E manually"). Each walk has him stood somewhere looking away
// from where he's sent, the map opened by M, a level of the keep picked by its arrows where the spot is on another, and
// the spot or the name clicked. Then no key is held, and every frame is read till he's there:
// - the map goes as he sets out, and he gets to the spot, in its place and on its floor, through doors on his own
//   floor alone;
// - over the shoulder and through his eyes the view comes round to his way and stays by it, turned no faster than a
//   head is, and never with a jerk (a door's own cut to the next place left out);
// - through his eyes he never walks off sideways or backwards;
// - a look of the player's own on the way is left alone, a hand still on the mouse as he sets out is none, the view
//   changed on the way turns on, and the map opened on the way to see where he is stops nothing;
// - no click is looked into for long;
// - the level he set out from stays drawn, furnished, to be looked at from the next.
// A spot past the walls and a drag across the map send him nowhere, and E held over the keep's door lets nobody out.
// The canaries: the view left as it was, which is found walking sideways, a spot he can be sent to clicked in each of
// those two's place, and the keep's door put on the gallery over it.
import { cameraYaw, viewMode, type ViewMode } from '../../../src/core/renderer';
import type { RoomId } from '../../../src/data/houses';
import { heldHour, holdHour } from '../../../src/game/clock';
import { journeying, onJourney } from '../../../src/game/journey';
import { roomHere, roomOpeningNow } from '../../../src/game/rooms';
import { pickedOnMap } from '../../../src/game/village';
import { WALK_VIEW } from '../../../src/game/walkView';
import { G } from '../../../src/state';
import { levelPicked, type OnSheet } from '../../../src/ui/mapLevels';
import { onSheet } from '../../../src/ui/mapSheetArt';
import { floorHere, isSheetDrawn, sheetHere } from '../../../src/ui/placeSheets';
import { villageMapOpen } from '../../../src/ui/villageMap';
import { forgetMapZoom } from '../../../src/ui/villageMapGestures';
import { angleBetween } from '../../../src/util';
import { groundHeight } from '../../../src/world/ground';
import type { MapSpot } from '../../../src/world/placeMap';
import { standAt } from './decorStand';
import { standAt as inVillage } from './draws';
import { frameDrawn } from './clipFrame';
import { boxOf, middleOf, type Lab, type PagePoint, type Pictured, type Report } from './lab';
import { checkAboveDoor, DoorsTaken, staysHolding, withDoorUpstairs } from './mapWalkDoors';
import { FAR_WARD, OVER_DOOR, PAST_WALLS, WALKS, type Start, type Walk } from './mapWalks';
import { LOOKS, turningFound, WALKING, type Read } from './mapWalkTurn';
import { goInto, outOfRooms } from './roomsEntered';
import { touchMode } from './uiTouch';

/** What it's asked for: its canary, or some of its walks alone, and how they're shown. */
export interface MapWalkOptions {
  canary: boolean;
  only: readonly string[] | null;
  pictures: boolean;
  /** every other frame pictured, from just before the click till he stands */
  film: boolean;
  /** the view left as it was before, for a film of that */
  still: boolean;
  /** by a finger, not the mouse */
  touch: boolean;
}

const NOON = 12;
/** frames the map takes to lie flat, and for its press or a name's to be taken */
const FOLD_FRAMES = 75;
const SETTLE = 4;
/** the longest a walk may take (frames), and how near the spot he must end (m), on its floor (m) */
const WALK_MOST = 60 * 90;
const THERE = 2.5;
const FLOOR_OFF = 1.8;
/** slower than this he stands (m/s) */
const STANDS = 0.1;
/** the mouse moved a little each frame as he sets out: till when (frames in), and how far (px) */
const RESTLESS = { till: 40, by: 5 };
/** the map opened on the way, and put away again; the view changed (frames in) */
const OPENS_MAP = { from: 70, till: 200 };
const CHANGES_VIEW = 45;
/** the longest a click may be looked into for a way (ms of the browser's time): half of it here is the floor's grid,
 *  made ahead where a player has stood there a while */
const PICK_MOST = 150;
/** a drag's length across the map (px) */
const DRAG = 90;

/** the longest a level picked may take to be painted (ms of the browser's time) */
const PAINTED_MOST = 40_000;
const { realFrame, realNow } = window.__labClock;
/** a film's frames kept of the lab's 60 a second, and those before the click and once he stands */
const FILM_EACH = 2;
const FILM_ROUND = 24;
/** a film's height (px) */
const FILM_TALL = 540;

let lines: string[], problems: string[], moments: Pictured[], asked: MapWalkOptions;
/** how long the last click was looked into (ms) */
let picking = 0;

/** What's picked on the map timed, till what's returned is called. */
function pickingTimed(): () => void {
  const { walk, go } = pickedOnMap;
  const timed = <Args extends unknown[]>(does: (...args: Args) => boolean) => (...args: Args): boolean => {
    const from = realNow();
    const sets = does(...args);
    picking = realNow() - from;
    return sets;
  };
  Object.assign(pickedOnMap, { walk: timed(walk), go: timed(go) });
  return () => void Object.assign(pickedOnMap, { walk, go });
}

/** A click of the mouse at `at`, or a finger's tap. */
const pressAt = (lab: Lab, at: PagePoint): Promise<void> => (asked.touch ? lab.tap(at) : lab.click(at));

/** `count` frames stepped, every other one filmed for `id`'s walk where a film is asked for. */
async function filmed(lab: Lab, id: string, count: number): Promise<void> {
  for (let frame = 0; asked.film && frame < count; frame++) {
    await lab.step(1);
    if (frame % FILM_EACH === 0) moments.push(frameDrawn(lab, `${id}-${moments.length}`, FILM_TALL));
  }
}
const shownNow = (): OnSheet => levelPicked() ?? { place: sheetHere(), floor: floorHere() };

/** He stands where the walk starts, in its view. */
async function stood(lab: Lab, { from, view }: { from: Start; view: ViewMode }): Promise<void> {
  G.player.walkTo = null;
  if ((roomHere() ?? null) !== from.room) {
    if (from.room) await goInto(lab, from.room);
    else outOfRooms();
  }
  await standAt(lab, from.x, from.z, from.facing, view, from.floor);
  await lab.step(SETTLE * 10);
  if (from === OVER_DOOR) checkAboveDoor();
}

/** The map open and flat, and the level picked by the arrows over the keep, as many presses as it's away. */
async function openAt(lab: Lab, levels: number): Promise<void> {
  forgetMapZoom();
  if (asked.touch) await lab.tap(middleOf(document.querySelector('#touch-village .tv-map')!));
  else await lab.press('KeyM');
  for (let frame = 0; frame < FOLD_FRAMES; frame++) {
    await lab.step(1);
    if (frame % 4 === 0) await realFrame();
  }
  if (!villageMapOpen()) throw new Error('lab: mapwalk: M opened no map');
  for (let press = 0; press < Math.abs(levels); press++) {
    const arrow = document.querySelectorAll('#vmap .vm-level')[levels < 0 ? 0 : 1];
    if (!arrow) throw new Error('lab: mapwalk: no arrows over the keep');
    await pressAt(lab, middleOf(arrow));
    await lab.step(SETTLE);
  }
  // (the map goes over to a level once it's painted: by the dev server's worker in seconds, a build's in a blink)
  const from = realNow();
  while (!isSheetDrawn(shownNow())) {
    if (realNow() - from > PAINTED_MOST) throw new Error("lab: mapwalk: the level picked was never painted");
    await lab.step(1);
    await realFrame();
  }
  await lab.step(SETTLE);
}

/** Where on the page the map shows `click`: a spot of it, or a name. */
function whereOn(click: MapSpot | string): PagePoint {
  if (typeof click === 'string') {
    const name = [...document.querySelectorAll('#vmap .vm-name')]
      .find((one) => (one.getAttribute('aria-label') ?? one.textContent ?? '').startsWith(click));
    if (!name) throw new Error(`lab: mapwalk: no "${click}" on the map`);
    return middleOf(name);
  }
  const sheet = boxOf(document.querySelector('#vmap .vm-sheet')!);
  const [across, down] = onSheet(shownNow().place.view, ...click);
  const spot = { x: sheet.left + across * sheet.width, y: sheet.top + down * sheet.height };
  // (a name over it takes the click, and leads to its own place)
  const over = document.elementFromPoint(spot.x, spot.y)?.closest('.vm-name');
  if (over) throw new Error(`lab: mapwalk: "${over.textContent}" lies over the spot ${click.join(', ')}`);
  return spot;
}

/** The frame as it stands; `moved`: the mouse had a part in it. */
function read(moved = false): Read {
  const { vel } = G.player, speed = Math.hypot(vel.x, vel.z), yaw = cameraYaw();
  return {
    yaw, speed, moved, room: roomHere(), walking: onJourney(), view: viewMode(),
    aside: speed > WALKING ? angleBetween(yaw + Math.PI, Math.atan2(vel.x, vel.z)) : 0,
  };
}

/** Whether he stands within `near` m of `ends`, on its floor. */
function isThere(ends: { room: RoomId | null; x?: number; z?: number; floor?: number }, near: number): boolean {
  if ((roomHere() ?? null) !== ends.room) return false;
  if (ends.x === undefined) return !journeying() && !roomOpeningNow();
  const { pos: { x, z }, vel } = G.player;
  return !journeying() && Math.hypot(vel.x, vel.z) < STANDS && Math.hypot(x - ends.x, z - ends.z!) < near
    && Math.abs(groundHeight(x, z) - ends.floor!) < FLOOR_OFF;
}

/** What the player does of his own at `frame` of `walk`: the mouse's move, if any. */
async function playedOn(lab: Lab, { id, does }: Walk, frame: number): Promise<[number, number] | undefined> {
  if (does === 'looks' && frame === LOOKS.at) return [LOOKS.by, 0];
  if (does === 'restless' && frame < RESTLESS.till) return [frame % 8 < 4 ? RESTLESS.by : -RESTLESS.by, 0];
  if (does === 'changesView' && frame === CHANGES_VIEW) await lab.press('KeyV');
  if (does !== 'opensMap') return undefined;
  if (frame === OPENS_MAP.from || frame === OPENS_MAP.till) await lab.press('KeyM');
  if (frame === OPENS_MAP.till - 1 && (!villageMapOpen() || !onJourney())) {
    problems.push(`${id}: the map opened on the way, he goes no further`);
  }
  return undefined;
}

/** Stepped with nothing held till he's there: a read a frame. The browser is let go where a door waits on its
 *  workers. */
async function walkedThere(lab: Lab, walk: Walk, doors: DoorsTaken, there: () => boolean): Promise<Read[]> {
  const reads: Read[] = [read()];
  for (let frame = 0; frame < WALK_MOST && !there(); frame++) {
    const look = await playedOn(lab, walk, frame);
    await lab.step(1, () => ({ look }));
    if (roomOpeningNow() || frame % 30 === 0) await realFrame();
    if (asked.film && frame % FILM_EACH === 0) {
      moments.push(frameDrawn(lab, `${walk.id}-${moments.length}`, FILM_TALL));
    }
    reads.push(read(!!look));
    doors.read();
    const { vel } = G.player;
    if (!journeying() && !roomOpeningNow() && Math.hypot(vel.x, vel.z) < STANDS) break;
  }
  problems.push(...doors.problems);
  return reads;
}

/** One walk, from its stand to its spot. */
async function walked(lab: Lab, walk: Walk): Promise<void> {
  await stood(lab, walk);
  await openAt(lab, walk.levels ?? 0);
  const { place, floor } = shownNow(), { click } = walk;
  const goes = typeof click === 'string'
    ? place.names(floor).find(({ text }) => text === click)?.goes
    : place.spotAt(...click, floor);
  const spot = goes && 'walk' in goes ? goes.walk : null;
  if (!spot && !walk.into) throw new Error(`lab: mapwalk: ${walk.id} is no spot to walk to`);
  const ends = walk.into ? { room: walk.into } : spot!, near = walk.near ?? THERE;
  if (asked.pictures) moments.push(await lab.screen(`${walk.id}: the map as it's clicked`, []));
  await filmed(lab, walk.id, FILM_ROUND);
  // In reach already, he can be through a door on the very first frame of the click.
  const doors = new DoorsTaken(walk.id);
  await pressAt(lab, whereOn(click));
  await lab.step(1);
  doors.read();
  if (villageMapOpen()) {
    problems.push(`${walk.id}: the map stayed open`);
    await lab.press('KeyM');
    await lab.step(FOLD_FRAMES);
    return;
  }
  if (picking > PICK_MOST) problems.push(`${walk.id}: its way took ${picking.toFixed(0)} ms to find`);
  const pickedIn = picking;
  const reads = await walkedThere(lab, walk, doors, () => isThere(ends, near));
  await filmed(lab, walk.id, FILM_ROUND * 2);
  const { pos } = G.player, places = doors.places.join(' > ');
  const said = viewMode() === 'top' ? '' : `, ${turningFound(walk, reads, problems)}`;
  lines.push(`  ${walk.id} (${walk.view}): ${places}, ${(reads.length / 60).toFixed(1)} s${said}, `
    + `its way found in ${pickedIn.toFixed(0)} ms`);
  if (!walk.levels && !isSheetDrawn({ place, floor })) {
    problems.push(`${walk.id}: the map of where he set out from was let go`);
  }
  if (!isThere(ends, near)) {
    problems.push(`${walk.id}: he ended in ${roomHere() ?? 'the village'} at ${pos.x.toFixed(1)}, ${pos.z.toFixed(1)}, `
      + `${groundHeight(pos.x, pos.z).toFixed(1)} m up, not at ${JSON.stringify(ends)}`);
  }
}

/** The map opened where the first walk starts, `does` done on it, and put away: it must stay open, and he where he
 *  is. */
async function mapStays(lab: Lab, id: string, does: () => Promise<void>): Promise<void> {
  await stood(lab, WALKS[0]);
  await openAt(lab, 0);
  let reached = 0;
  const heard = (): void => void reached++;
  document.querySelector('#vmap')!.addEventListener('click', heard, true);
  await does();
  await lab.step(SETTLE);
  document.querySelector('#vmap')!.removeEventListener('click', heard, true);
  if (!reached) problems.push(`${id}: no click ever reached the map`);
  if (!villageMapOpen() || G.player.walkTo) problems.push(`${id}: he was sent somewhere`);
  else lines.push(`  ${id}: the map stays open, and he stays`);
  if (villageMapOpen()) await lab.press('KeyM');
  await lab.step(FOLD_FRAMES);
}

/** What sends him nowhere: a click past the walls, and a drag from one spot he could go to, to another. `plant`: each
 *  is a click on such a spot. */
async function nowhereFound(lab: Lab, plant = false): Promise<void> {
  await mapStays(lab, 'past the walls', () => lab.click(whereOn(plant ? FAR_WARD : PAST_WALLS)));
  await mapStays(lab, 'a drag', async () => {
    const from = whereOn(FAR_WARD);
    await lab.mouseDown(from);
    for (let step = 1; step <= 6 && !plant; step++) await lab.mouseTo({ x: from.x + (DRAG * step) / 6, y: from.y });
    await lab.mouseUp({ x: from.x + (plant ? 0 : DRAG), y: from.y });
  });
}

/** E held on the gallery right over the keep's door: it's a floor down, and lets nobody out. */
async function shutFromAbove(lab: Lab): Promise<void> {
  await stood(lab, { from: OVER_DOOR, view: 'first' });
  if (await staysHolding(lab)) lines.push("  E held over the keep's door: he stays");
  else problems.push("over the keep's door: E let him out through the floor");
}

/** The view left as it was before, a spot he's sent to clicked where he should be sent nowhere, and the keep's door
 *  on the gallery over it: all found. */
async function planted(lab: Lab): Promise<void> {
  WALK_VIEW.still = true;
  await walked(lab, WALKS[0]);
  WALK_VIEW.still = false;
  await nowhereFound(lab, true);
  await withDoorUpstairs(async () => {
    await walked(lab, WALKS.find(({ id }) => id === 'overDoorToWard')!);
    await shutFromAbove(lab);
  });
  const plants = {
    sideways: 'the view left still, he walks off sideways',
    'past the walls: he was sent': 'a click in the ward, taken for one past the walls',
    'a drag: he was sent': 'a click in the ward, taken for a drag',
    'by no door on his floor': "the keep's door on the gallery over it, he goes out from up there",
    'E let him out': "the keep's door on the gallery over it, E held there",
  };
  const found = problems;
  problems = [];
  for (const [says, what] of Object.entries(plants)) {
    if (found.some((problem) => problem.includes(says))) lines.push(`  canary: ${what}: found`);
    else problems.push(`canary: ${what}: never found`);
  }
}

/** `lab mapwalk`'s walks. */
export async function mapWalk(lab: Lab, options: MapWalkOptions): Promise<Report> {
  asked = options;
  const { canary, only, still, touch } = options;
  lines = [];
  problems = [];
  moments = [];
  const walks = only ? WALKS.filter(({ id }) => only.includes(id)) : WALKS;
  if (!walks.length) throw new Error(`lab: mapwalk: no such walk; ${WALKS.map(({ id }) => id).join(', ')}`);
  const heldBefore = heldHour();
  await inVillage(lab, { biome: G.arena.biome, view: 'third', village: true, hour: NOON });
  // (each of the castle's places built first: a door on the way then opens as it does once he's been through it)
  const inCastle = canary || walks.some(({ from }) => from.room);
  if (inCastle) for (const room of ['castleHigh', 'castleCellars', 'castle'] as const) await goInto(lab, room);
  if (touch) await touchMode(lab);
  const timedNoMore = pickingTimed();
  try {
    WALK_VIEW.still = still;
    if (canary) await planted(lab);
    else {
      for (const walk of walks) await walked(lab, walk);
      if (inCastle && !only) {
        await nowhereFound(lab);
        await shutFromAbove(lab);
      }
    }
  } finally {
    timedNoMore();
    WALK_VIEW.still = false;
    outOfRooms();
    holdHour(heldBefore);
  }
  const summary = canary ? 'planted faults'
    : `${walks.length} ${walks.length === 1 ? 'walk' : 'walks'} picked on the map`;
  const text = [`mapwalk: ${summary}`, ...lines].join('\n');
  return { text, problems, moments };
}
