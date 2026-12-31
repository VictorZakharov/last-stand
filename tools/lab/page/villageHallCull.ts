// `lab village`'s hall culled by its doorway: the hero in the hall of heroes turned to its door, the square beyond it,
// and the frame drawn with what stands outside culled by the doorway (`world/doorways.ts`) and without, at midnight
// and at noon: the scene's draws must fall and no pixel may change (from play, a perf report "looking at plaza from
// hall": 555 draws, the village drawn behind the hall's walls). Then walked in, turned to the dais, the camera
// trailing him in the doorway's opening: the same (a perf report "village needs to be 144 fps": from there nothing
// was culled, the grass behind the walls 35 ms of the 4080's scene pass at 20.7 Mpx). Then on the square, facing the
// hall: what stands inside its walls is culled by the doorway from outside (its room and the heroes on its dais were
// 128 of the frame's 429 draws, whatever the doorway showed of them; off the doorway's line it culls about
// half). `canary` culls all, the doorway or not, which
// must change the frame.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { holdHour } from '../../../src/game/clock';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import { HALL, TERRACE } from '../../../src/data/village';
import { fadedWhole } from '../../../src/core/seeThrough';
import { doorwayReport, setDoorCull } from '../../../src/world/doorways';
import * as meadow from '../../../src/world/meadow';
import { drawFrame, type Canvas } from './light';
import { grassVertices } from './grassCount';
import { VILLAGE_SPOT } from './draws';
import type { LightsChecked } from './villageLights';

/** how far in from the door the hero stands (m), looking out of it and walked in, turned to the dais (the camera
 *  trailing him in the doorway), the hours read, and the frames he's given to settle */
const IN_FROM = 7;
const WALKED_IN = 4.6;
/** the fewest triangles the doorway must cull walked in, the grass's aside: the trees behind the walls are 61k */
const TREES_CULLED = 20_000;
const HOURS = [0, 12];
const SETTLE = 30;
/** how many frames a stand waits at most for the hall's roof and front to fade back whole: thinned to a ghost from
 *  above (a check before this one read the hall from above), they come back over a moment, and the cull holds off
 *  while they're thinned, as what's past them shows */
const FADE_FRAMES = 300;
/** the most presses of V to come round to a view (top, over the shoulder, through the eyes) */
const VIEWS = 3;
/** how far a channel may move and still be the same (a byte's step: the frames are drawn alike) */
const SAME = 1.5 / 255;
/** the most of the frame's pixels the cull may change */
const MOST_CHANGED = 0.0005;
/** where on the square he stands, facing the hall: how far aside of its doorway's line and in from the square's
 *  middle (m), and the fewest draws the doorway must cull there of what stands inside the hall (its room's, its
 *  heroes') */
const SQUARE_ASIDE = 5.5;
const SQUARE_IN = 4;
const INSIDE_CULLED = 20;
/** the most of the frame's pixels the cull may change from outside: the dais's heroes are a few hundred pixels of
 *  it, so one of them culled whole is 0.013% (the cull reads 0) */
const MOST_CHANGED_OUTSIDE = 0.00002;

/** A frame drawn by the game's camera: its pixels, and the scene's draws in it (those by the game's camera) and the
 *  triangles they drew. */
export interface Counted { canvas: Canvas; draws: number; triangles: number }

/** The frame drawn now, its scene's draws and their triangles counted: the engine's own counts of its frame (its
 *  scene's pass, the sun's map and the lamps' apart). They were three's draws by the game's camera, counted round its
 *  `renderBufferDirect`, which three's WebGPU renderer hasn't got: every check that counted a frame stopped there. */
export function countedFrame(lab: Lab): Counted {
  const canvas = drawFrame(lab);
  const stats = RUST.bridge?.stats;
  if (!stats) throw new Error('lab: village: the engine is not drawing');
  return { canvas, draws: stats.draws, triangles: stats.triangles };
}

/** Whether the light of the pixel at `at` moved between `a` and `b`. */
function movedAt(a: Canvas, b: Canvas, at: number): boolean {
  const red = Math.abs(a.pixels[at] - b.pixels[at]);
  const green = Math.abs(a.pixels[at + 1] - b.pixels[at + 1]);
  const blue = Math.abs(a.pixels[at + 2] - b.pixels[at + 2]);
  return Math.max(red, green, blue) > SAME;
}

/** The share of the pixels whose light moved between `a` and `b`. */
export function changedShare(a: Canvas, b: Canvas): number {
  let changed = 0;
  for (let at = 0; at < a.pixels.length; at += 4) if (movedAt(a, b, at)) changed++;
  return changed / (a.pixels.length / 4);
}

/** The share of the pixels whose light in both `one` and `again` is another than in `other`, drawn between them, and
 *  the box round them (pixels, from the canvas's first row). */
export function changedInBoth(one: Canvas, other: Canvas, again: Canvas): { share: number; where: string } {
  let changed = 0;
  let left = Infinity, right = -1, first = Infinity, last = -1;
  for (let at = 0; at < one.pixels.length; at += 4) {
    if (!movedAt(one, other, at) || !movedAt(again, other, at)) continue;
    const column = (at / 4) % one.width, row = Math.floor(at / 4 / one.width);
    changed++;
    left = Math.min(left, column);
    right = Math.max(right, column);
    first = Math.min(first, row);
    last = Math.max(last, row);
  }
  const where = changed ? `columns ${left} to ${right}, rows ${first} to ${last}` : 'nowhere';
  return { share: changed / (one.pixels.length / 4), where };
}

/** V pressed (a frame held: held every frame, each would be a press) until the view is `view`, let settle. */
export async function viewBy(lab: Lab, view: ViewMode): Promise<void> {
  for (let press = 0; press < VIEWS && viewMode() !== view; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(1);
  }
  if (viewMode() !== view) {
    const open = [...document.querySelectorAll('.show, .open')].map((element) => element.id).filter(Boolean).join();
    const stuck = `at ${viewMode()}, open: ${open || 'nothing'}`;
    throw new Error(`lab: village: V never came round to the ${view} view, ${stuck}`);
  }
  await lab.step(SETTLE);
}

/** The hero in the hall, turned to its door with the camera over his shoulder behind him, let settle (from above,
 *  its roof is cut away and nothing is culled; the village's top view is its panels', so it's V that leaves it). */
export async function inHallLookingOut(lab: Lab): Promise<void> {
  const at = new Vec3(TERRACE.x, 0, HALL.door - IN_FROM);
  at.y = groundHeight(at.x, at.z);
  G.player.walkTo = null;
  // (facing 0 is along +z, out of the door)
  G.player.place(at, 0);
  await viewBy(lab, 'third');
  faceCamera(0);
  await lab.step(SETTLE);
}

/** The hero walked in, turned to the dais, the camera over his shoulder behind him in the doorway's opening, let
 *  settle (where a perf report stood him: -1.7,-19.3 facing 181 degrees). */
async function inHallFromDoorway(lab: Lab): Promise<void> {
  const at = new Vec3(TERRACE.x, 0, HALL.door - WALKED_IN);
  at.y = groundHeight(at.x, at.z);
  G.player.walkTo = null;
  G.player.place(at, Math.PI);
  await viewBy(lab, 'third');
  faceCamera(Math.PI);
  await lab.step(SETTLE);
}

/** The hero on the square off the doorway's line, turned to the doorway over his shoulder, let settle (on its line
 *  the cone through it meets nearly all of the hall's inside, and culls 3 of its 100 draws: off it, about half). */
async function onSquareFacingHall(lab: Lab): Promise<void> {
  const at = new Vec3(TERRACE.x + SQUARE_ASIDE, 0, VILLAGE_SPOT[1] - SQUARE_IN);
  at.y = groundHeight(at.x, at.z);
  const facing = Math.atan2(TERRACE.x - at.x, HALL.door - at.z);
  G.player.walkTo = null;
  G.player.place(at, facing);
  await viewBy(lab, 'third');
  faceCamera(facing);
  await lab.step(SETTLE);
}

/** Whether the game's camera stands in the doorway's opening, through the front wall's thickness. */
function cameraInDoorway(): boolean {
  const eye = G.camera.position;
  const across = Math.abs(eye.x - TERRACE.x) < HALL.doorHalf;
  return across && eye.z > HALL.inFront && eye.z < HALL.door;
}

/** Where the hero stands for a reading: its name, how he's stood there, whether the doorway shows grass (where it
 *  doesn't, what's culled is the grass behind the walls: the parts out there are past the camera's view already, and
 *  the grass is culled by its tiles, its draws as many), and whether he's outside (what's culled is inside). */
interface Stand { name: string; place: (lab: Lab) => Promise<void>; seesGrass: boolean; outside: boolean }

const STANDS: Stand[] = [
  { name: 'looking out of it', place: inHallLookingOut, seesGrass: true, outside: false },
  { name: 'walked in, the camera in the doorway', place: inHallFromDoorway, seesGrass: false, outside: false },
  { name: 'on the square, facing it', place: onSquareFacingHall, seesGrass: true, outside: true },
];

/** The grass hidden from an eye within an occluder, as it was (a commit from before it has no such hold: an A/B's
 *  other side loads this module too, and a name it lacks would stop every command loading there). */
function holdEyeWithinOccluders(held: boolean): void {
  const hold = (meadow as { holdEyeWithinOccluders?: (held: boolean) => void }).holdEyeWithinOccluders;
  hold?.(held);
}

/** What one hour's frames read (`readHour`). */
interface HourRead {
  culled: number;
  whole: number;
  changed: number;
  where: string;
  flicker: { share: number; where: string };
  grass: number;
  grassWhole: number;
  triangles: number;
  trianglesWhole: number;
}

/** One hour's frames culled (or, the canary, culled whole) and not: their draws, the share of pixels the cull changed
 *  (another in the whole frame than in both culled ones, drawn before it and after) and where, the share that moved
 *  between the two culled frames, drawn alike, and the grass's vertices drawn in each. */
async function readHour(lab: Lab, hour: number, canary: boolean): Promise<HourRead> {
  holdHour(hour);
  await lab.step(SETTLE);
  // (after a check from above, the roof was still a ghost at midnight's reading here, and nothing was culled)
  for (let frame = 0; frame < FADE_FRAMES && (fadedWhole('hallRoof') || fadedWhole('hallFront')); frame++) {
    await lab.step(1);
  }
  setDoorCull(canary ? 'all' : 'door');
  const culled = countedFrame(lab);
  const grass = grassVertices();
  setDoorCull('off');
  const whole = countedFrame(lab);
  const grassWhole = grassVertices();
  // (what the cull leaves out is missing from both. One moment drawn over and over stands still but for a small jump
  // every dozen frames or more, up to 0.02% of the pixels, on `main` as here: read against one culled frame alone, a
  // jump between the two was taken for the cull's, 0.03 to 0.065%, and failed the check now and then)
  setDoorCull(canary ? 'all' : 'door');
  const again = countedFrame(lab);
  setDoorCull('door');
  const { share: changed, where } = changedInBoth(culled.canvas, whole.canvas, again.canvas);
  const flicker = changedInBoth(culled.canvas, again.canvas, culled.canvas);
  return {
    culled: culled.draws, whole: whole.draws, changed, where, flicker, grass, grassWhole,
    triangles: culled.triangles, trianglesWhole: whole.triangles,
  };
}

/** `share` as a reading says it. */
const percent = (share: number): string => `${(share * 100).toFixed(3)}%`;

/** `count` in thousands, as a reading says it. */
const thousands = (count: number): string => `${Math.round(count / 1000)}k`;

/** What one stand's readings found: its line, its problems, and whether the canary's plant showed. */
interface StandRead { line: string; problems: string[]; changedAny: boolean; grassGone: boolean }

/** One stand's frames culled by the doorway against drawn whole, at midnight and noon. */
async function readStand(lab: Lab, stand: Stand, canary: boolean): Promise<StandRead> {
  await stand.place(lab);
  const read: string[] = [];
  const problems: string[] = [];
  let changedAny = false;
  let grassGone = false;
  const at = `hall culled by its door, ${stand.name}`;
  // (walked in, the camera must be where the report had it, or this reads a frame the cull always took)
  if (!stand.seesGrass && !cameraInDoorway()) problems.push(`${at}: the camera isn't in the doorway`);
  if (stand.outside && G.camera.position.z <= HALL.door) problems.push(`${at}: the camera isn't before the hall`);
  for (const hour of HOURS) {
    const { culled, whole, changed, where, flicker, grass, grassWhole, triangles, trianglesWhole } =
      await readHour(lab, hour, canary);
    read.push(`${hour}:00 ${whole} -> ${culled} draws, ${percent(changed)} of pixels changed (${where}; `
      + `${percent(flicker.share)} between two frames culled alike, ${flicker.where}), `
      + `${grassWhole} -> ${grass} of the grass's vertices, ${thousands(trianglesWhole)} -> ${thousands(triangles)}`
      + ' triangles');
    if (grass === 0) grassGone = true;
    const most = stand.outside ? MOST_CHANGED_OUTSIDE : MOST_CHANGED;
    if (changed > most) changedAny = true;
    if (canary) continue;
    if (stand.seesGrass && culled >= whole) {
      // (with why: each condition the cull takes, as it stands now)
      const village = G.scene.getObjectByName('village')!;
      problems.push(`${at}: at ${hour}:00 no draw was culled (${doorwayReport(G.camera, village)})`);
    }
    if (stand.outside && whole - culled < INSIDE_CULLED) {
      problems.push(
        `${at}: at ${hour}:00 ${whole - culled} draws of the hall's inside were culled, not ${INSIDE_CULLED}`
      );
    }
    // (half of it at least: the tiles meeting the hall's box are kept, as what's merged spans the village)
    // (and the trees round the village, instanced, culled by their cells: `hideCellsWhere` in `culling.ts`)
    if (!stand.seesGrass && trianglesWhole - triangles < TREES_CULLED) {
      problems.push(`${at}: at ${hour}:00 the trees behind the hall's walls were drawn (${thousands(triangles)} of `
        + `${thousands(trianglesWhole)} triangles)`);
    }
    if (!stand.seesGrass && grass > grassWhole / 2) {
      problems.push(`${at}: at ${hour}:00 the grass behind the hall's walls was drawn (${grass} of ${grassWhole})`);
    }
    if (changed > most) problems.push(`${at}: at ${hour}:00 the frame changed`);
    // (from play, "grass is gone, from here, or anywhere in hall of heroes": the camera within the hall's own
    // occluder, every tile of the meadow was hidden behind it)
    if (stand.seesGrass && grass === 0) problems.push(`${at}: at ${hour}:00 no grass is drawn out of the door`);
  }
  const line = `${at} (the scene's draws whole -> culled): ${read.join('; ')}`;
  return { line, problems, changedAny, grassGone };
}

/** The frame in the hall culled by the doorway against drawn whole, from each stand, at midnight and noon. */
export async function hallCulledByDoor(lab: Lab, canary: boolean): Promise<LightsChecked> {
  const view = viewMode();
  const reads: StandRead[] = [];
  holdEyeWithinOccluders(canary);
  try {
    for (const stand of STANDS) reads.push(await readStand(lab, stand, canary));
  } finally {
    holdEyeWithinOccluders(false);
    setDoorCull('door');
    holdHour(null);
    await viewBy(lab, view);
  }
  const lines = reads.map((read) => read.line);
  const problems = reads.flatMap((read) => read.problems);
  // (looking out, the grass and all outside culled; from the square, what's inside)
  const outside = reads.filter((read, k) => STANDS[k].outside);
  const caught = canary ? reads[0].changedAny && reads[0].grassGone && outside.every((read) => read.changedAny) : null;
  return { lines, problems, caught, moments: [] };
}
