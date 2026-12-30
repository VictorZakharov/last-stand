// Highwarden on its large map (sheet.ts, ui/villageMap.ts): the whole castle out of doors as its minimap has it, and with him in
// the keep, the keep's roof off and the floor he's on laid where it stands. Run by a worker (sheet.worker.ts), and on the
// page where there is none.
import { KEEP, type Spot } from '../../../data/castlePlan';
import type { SheetPainted, SheetScale, SheetView } from '../../../ui/mapSheetArt';
import type { FloorShot, SheetFloor } from '../../placeMap';
import { boxed, circle, outlined, standing, type Ctx, type Metre } from './ink';
import { KEEP_FLOORS, type KeepPlace } from './keepFloors';
import { DOOR, FLOOR_ROUND } from './roomsMap';
import { paintWard } from './wardPaint';
import { paintWilds } from './wilds';

export const SHEET_TITLE = 'Highwarden';
/** what it shows (m, the ward's): the walls and the garden clear of the border and its fade all round, in the sheet's shape */
export const SHEET_VIEW: SheetView = { x0: -53, x1: 79, z0: -66.6, z1: 40 };
/** how far round the ward's middle its ground is painted, for the sheet's corners (m) */
const REACH = 68;
const WASH = { gamma: 0.8, rich: 1.1 };
/** the scale stands east of the gate, clear of it and between two folds of the sheet; its words larger than the village's,
 *  whose sheet shows half as much of the world */
const SCALE: SheetScale = { at: 0.634, words: 18 };

/** The keep's walls and turrets from above, in its own metres. */
function keepShape(): Path2D {
  const { half, deep, turret } = KEEP, path = boxed(-half, -deep, half, deep);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) path.addPath(circle(turret.r, sx * turret.x, sz * turret.z));
  return path;
}

/** its title stands a little to the west, so the fold through the sheet's middle falls between two letters: it took the W's
 *  thin arm. Both have their ink there still. */
const TITLE_FOLD: SheetPainted['onFold'] = { aside: -3, ink: 0.8 };

/** the light let into the rooms (laid on by `color-dodge`): their picture is of rooms by lamplight, the sheet of a place by day */
const DAYLIGHT = 'rgba(120,112,98,.42)';
/** the tops of the keep's walls */
const WALLS_TOP = '#6f675a';
/** how high they stand over the court with a floor laid open (m), for their shadow */
const WALLS_CUT = 4.3;
/** A floor in its place of the keep's. */
type Laid = SheetFloor & { place: KeepPlace };

/** `shot`'s floor painted on the sheet itself, its picture between its walls. */
function* paintFloor(c: Ctx, metre: Metre, { place, floor, picture, from, to }: FloorShot & { place: KeepPlace }): Generator<void> {
  yield* KEEP_FLOORS[place][floor].paint!(c, { metre, reach: FLOOR_ROUND.r, pictured: true, lay(shape) {
    c.save();
    c.clip(shape);
    c.imageSmoothingQuality = 'high';
    c.drawImage(picture, from[0], from[1], to[0] - from[0], to[1] - from[1]);
    c.restore();
  } });
}

/** The keep opened: its floor laid where its roof would be, to the walls' own faces. (Laid over the roof it had to reach out past
 *  it, and what its minimap has round the keep showed all round as a coloured ditch, across the front steps too: a review's.) */
function* layFloor(c: Ctx, metre: Metre, laid: Laid): Generator<void> {
  const { outs, rooms } = KEEP_FLOORS[laid.place][laid.floor], shape = keepShape();
  c.save();
  c.translate(KEEP.x, KEEP.z);
  standing(c, metre, shape, WALLS_TOP, WALLS_CUT, 0.2);
  // (its edge first and the whole of it over that: ruled last, each turret's round showed through the walls)
  outlined(c, metre, shape, DOOR.out * 2, 'rgba(18,14,10,.9)');
  c.fillStyle = WALLS_TOP;
  c.fill(shape);
  const within = keepShape();
  within.addPath(outs());
  c.clip(within);
  if ('from' in laid) yield* paintFloor(c, metre, laid);
  else if ('planned' in laid) {
    yield* KEEP_FLOORS[laid.place][laid.floor].paint!(c, { metre, reach: FLOOR_ROUND.r, pictured: false, lay: () => undefined });
  } else {
    const { picture, reach } = laid;
    c.imageSmoothingQuality = 'high';
    c.drawImage(picture, -reach, -reach, reach * 2, reach * 2);
  }
  c.globalCompositeOperation = 'color-dodge';
  c.fillStyle = DAYLIGHT;
  c.fill(rooms());
  c.restore();
}

/** Highwarden, its lamps at `lamps`, and the keep opened to `floor` where he's in it. */
export const highwarden = (lamps: readonly Spot[], floor: Laid | null): SheetPainted => ({
  title: SHEET_TITLE, view: SHEET_VIEW, wash: WASH, scale: SCALE, onFold: TITLE_FOLD,
  * paint(c, metre) {
    yield* paintWard(c, metre, REACH, lamps, !!floor);
    yield* paintWilds(c, metre, SHEET_VIEW);
    if (!floor) return;
    yield* layFloor(c, metre, floor);
    yield;
  },
});
