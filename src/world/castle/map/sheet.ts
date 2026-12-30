// Highwarden on the large map (M, ui/villageMap.ts): one sheet of the whole castle out of doors, unfolded in its ward and in its
// keep alike. In the keep the roof is off it and the floor he's on stands in it, its rooms named, with the ward round it (from
// the owner: "inside it should display outside too"). sheetPaint.ts paints it; here are its names and what each is for.
import { ARCH, PLACES, SAND_R, STABLE_DEEP } from '../../../data/castle';
import { CELLAR_PLAN, CELLAR_ROOMS } from '../../../data/castleCellars';
import { byFountain, GARDEN, RING } from '../../../data/castleGarden';
import { HIGH_PLAN } from '../../../data/castleHigh';
import { INSIDE, UPPER } from '../../../data/castleKeep';
import { GATE, inFrame, KEEP, type Frame, type Spot } from '../../../data/castlePlan';
import type { FloorPlan } from '../../../data/castlePlans';
import { KEEP_PLAN, KEEP_ROOMS } from '../../../data/castleRooms';
import { castleSpot, type KeepLevel } from '../../../data/castleSpots';
import { drawnOutside } from '../../../ui/sheetAside';
import { isPictured, type SheetAsk } from '../../../ui/sheetTold';
import type { PlaceSheet, SheetGoes, SheetLevel, SheetName } from '../../placeMap';
import type { KeepPlace } from './keepFloors';
import { CELLAR_ROOM_NAMES, GALLERIES, HIGH_ROOM_NAMES, KEEP_ROOM_NAMES } from './names';
import { highwarden, SHEET_TITLE, SHEET_VIEW } from './sheetPaint';

/** What the worker is asked besides: where the ward's lamps stand, and the place whose floor is laid in the keep. */
export interface WardAsk extends SheetAsk { lamps: readonly Spot[]; place: string }

/** a walk to a spot of the ward, from wherever he is */
const toWard = ([x, z]: Spot): SheetGoes => ({ walk: { room: 'castle', x, z, floor: 0 } });
/** a place against a wall: named `named` m out from its back, walked to `walked` m out */
const before = (frame: Frame, named: number, walked: number): { at: Spot; goes: SheetGoes } =>
  ({ at: inFrame(frame, 0, named), goes: toWard(inFrame(frame, 0, walked)) });

/** a name as a map letters it, the village's among them: Library, not The Library */
const lettered = (called: string): string => called.replace(/^The /, '');

/** The castle out of doors, the most wanted first. */
const OUTSIDE: readonly SheetName[] = [
  { text: "Wayfarer's Arch", at: [ARCH.x, ARCH.z], goes: { use: 'castleOut' } },
  { text: "Marshal's Garden", at: [GARDEN.x, GARDEN.z], goes: toWard(byFountain(-(RING.from + RING.to) / 2, 0)) },
  { text: 'Smithy', ...before(PLACES.smithy, 2, 6.8) },
  { text: 'Stable', ...before(PLACES.stable, STABLE_DEEP / 2, STABLE_DEEP + 1.4) },
  { text: 'Gatehouse', at: [GATE.x, GATE.z], goes: toWard([GATE.x, GATE.z - GATE.deep - 2.6]) },
  { text: 'Training Ground', at: [PLACES.sand.x, PLACES.sand.z], goes: toWard([PLACES.sand.x + SAND_R + 1.2, PLACES.sand.z]) },
  { text: 'Watch-fire', at: [PLACES.fire.x, PLACES.fire.z], goes: toWard([PLACES.fire.x, PLACES.fire.z + 2.6]) },
  { text: 'Mews', ...before(PLACES.mews, 1.6, 5) },
  { text: 'Kitchen Yard', at: [PLACES.cauldron.x, PLACES.cauldron.z], goes: toWard([PLACES.cauldron.x + 3, PLACES.cauldron.z + 1.6]) },
  { text: 'Barracks', ...before(PLACES.barracks, 2, 6) },
  // (over both their stalls: between them it hid the nearer)
  { text: 'Traders', at: [13.5, 4.4], goes: toWard([10.4, 9]) },
  { text: "Archers' Range", at: inFrame(PLACES.range, 0, 3), goes: toWard(inFrame(PLACES.range, 0, 13)) },
  { text: 'Orchard', at: [PLACES.orchard.x, PLACES.orchard.z], goes: toWard([PLACES.orchard.x - 2, PLACES.orchard.z + 2.4]) },
];
/** (between its roof's chimneys and its dormers) */
const THE_KEEP: SheetName = {
  text: 'Keep', at: [KEEP.x, KEEP.z + 3.8], goes: { use: 'keepDoor' }, into: ['castleKeep', 'castleHigh', 'castleCellars'],
};

/** the keep: its walls, and the turrets at either end, which stand further out */
const BUILDING = ((): PlaceSheet['building'] => {
  const { x, z, half, deep, turret } = KEEP, out = turret.x + turret.r;
  const turrets = [-turret.z, turret.z].map((end) => [[x - out, z + end - turret.r], [x + out, z + end + turret.r]] as const);
  return [[[x - half, z - deep], [x + half, z + deep]], ...turrets];
})();
/** which level of the keep is shown, said and picked over its north wall */
const SAID_AT: Spot = [KEEP.x, KEEP.z - INSIDE.z - 2];

/** the ward's lamps, told as it's built: he comes to the keep through it */
let wardLamps: readonly Spot[] = [];

/** What a place of the castle's has of its own on the sheet; `level`: the keep's it shows on a floor of its own. */
interface Sheeted extends Pick<PlaceSheet, 'id' | 'names' | 'at' | 'indoors'> { level(floor: number): KeepLevel }
/** The sheet as that place has it. */
const sheetOf = ({ level, ...place }: Sheeted): PlaceSheet => ({
  title: SHEET_TITLE, view: SHEET_VIEW, building: BUILDING, ...place,
  levels: { at: SAID_AT, all: () => KEEP_LEVELS },
  spotAt(x, z, floor) {
    const spot = castleSpot(level(floor), x, z);
    return spot && { walk: spot };
  },
  painted: (floor) => highwarden(wardLamps, floor && { ...floor, place: place.id as KeepPlace }),
  async aside(words, floor) {
    const picture = floor && isPictured(floor) ? await createImageBitmap(floor.picture as HTMLCanvasElement) : null;
    const laid = picture ? { ...floor!, picture } : floor;
    const ask: WardAsk = { words, lamps: wardLamps, floor: laid, place: place.id };
    return drawnOutside(() => new Worker(new URL('./sheet.worker.ts', import.meta.url), { type: 'module' }), ask,
      picture ? [picture] : []);
  },
});

const WARD_NAMES = [THE_KEEP, ...OUTSIDE];
const WARD_SHEET = sheetOf({ id: 'castle', at: (x, z) => [x, z], indoors: false, names: () => WARD_NAMES, level: () => 'roof' });
/** The ward's, with its `lamps` on it. */
export function wardSheet(lamps: readonly Spot[]): PlaceSheet {
  wardLamps = lamps;
  return WARD_SHEET;
}

/** A floor of the keep: the place it's in, its plan, which storey of it, what its rooms are called and how high it is there. */
interface Storey<Id extends string> { in: KeepPlace; plan: FloorPlan<Id>; up?: true; called: Readonly<Record<Id, string>>; high?: number }
/** a walk to a spot of one of the keep's places, on a floor `floor` m high */
const toKeep = (room: KeepPlace, [x, z]: Spot, floor = 0): SheetGoes => ({ walk: { room, x, z, floor } });
/** how far a name may run over the keep's outer wall (m), and a room's own way there */
const RIM = KEEP.half - INSIDE.x - 0.2;
const rimOf = (west: number, east: number): number => (west <= -INSIDE.x ? -RIM : east >= INSIDE.x ? RIM : 0);
/** the galleries go round the hall: named and walked to over its lower end */
const OVER_HALL: Spot = [0, (UPPER.bridge[0] + UPPER.bridge[1]) / 2];

function roomsOf<Id extends string>({ in: place, plan, up, called, high }: Storey<Id>): SheetName[] {
  return plan.rooms.filter((room) => room.up === !!up).map((room): SheetName => {
    const [x, z] = [(room.west + room.east) / 2, (room.north + room.south) / 2];
    return { text: lettered(called[room.id]), at: [KEEP.x + x, KEEP.z + z], goes: toKeep(place, [x, z], high),
      room: { wide: room.east - room.west, deep: room.south - room.north, rim: rimOf(room.west, room.east) } };
  });
}
/** the cells and the passage before them, by one name: four lay on one another, over all there was to see of them */
const CELLS = ((): SheetName => {
  const { gaol } = CELLAR_ROOMS;
  const [north, wide] = [(gaol.north + gaol.south) / 2, INSIDE.x - gaol.west];
  return { text: lettered(CELLAR_ROOM_NAMES.gaol), at: [KEEP.x + gaol.west + wide / 2, KEEP.z + north],
    goes: toKeep('castleCellars', [(gaol.west + gaol.east) / 2, north]), room: { wide, deep: gaol.south - gaol.north, rim: RIM } };
})();
const IN_CELLS: readonly string[] = [CELLAR_ROOM_NAMES.gaol, CELLAR_ROOM_NAMES.cellMiddle, CELLAR_ROOM_NAMES.cellNorth, CELLAR_ROOM_NAMES.cellSouth].map(lettered);

/** A place of the keep's: each of its floors, the level it is and its rooms, with the castle out of doors round it. */
function insideSheet(id: KeepPlace, floors: readonly { level: KeepLevel; rooms: readonly SheetName[] }[]): PlaceSheet {
  const names = floors.map(({ rooms }) => [...rooms, ...OUTSIDE]);
  return sheetOf({ id, at: (x, z) => [KEEP.x + x, KEEP.z + z], indoors: true, names: (floor) => names[floor], level: (floor) => floors[floor].level });
}

export const KEEP_SHEET = insideSheet('castleKeep', [
  { level: 'ground', rooms: roomsOf({ in: 'castleKeep', plan: KEEP_PLAN, called: KEEP_ROOM_NAMES }) },
  { level: 'first', rooms: [
    { text: lettered(GALLERIES), at: [KEEP.x + OVER_HALL[0], KEEP.z + OVER_HALL[1]], goes: toKeep('castleKeep', OVER_HALL, UPPER.top),
      room: { wide: KEEP_ROOMS.hall.east - KEEP_ROOMS.hall.west, deep: UPPER.bridge[1] - UPPER.bridge[0] } },
    // (seen down through the galleries, dark: with no name it read as a room not found yet)
    { text: 'Hall Below', at: [KEEP.x, KEEP.z + (UPPER.north + UPPER.bridge[0]) / 2], goes: toKeep('castleKeep', [0, 0]),
      room: { wide: UPPER.edge * 2, deep: UPPER.bridge[0] - UPPER.north } },
    ...roomsOf({ in: 'castleKeep', plan: KEEP_PLAN, up: true, called: KEEP_ROOM_NAMES, high: UPPER.top }),
  ] },
]);
export const HIGH_SHEET = insideSheet('castleHigh', [
  { level: 'second', rooms: roomsOf({ in: 'castleHigh', plan: HIGH_PLAN, called: HIGH_ROOM_NAMES }) },
]);
export const CELLAR_SHEET = insideSheet('castleCellars', [
  { level: 'cellars', rooms: [
    CELLS, ...roomsOf({ in: 'castleCellars', plan: CELLAR_PLAN, called: CELLAR_ROOM_NAMES }).filter(({ text }) => !IN_CELLS.includes(text)),
  ] },
]);
/** The keep's levels, the highest first: its roof as the ward's own sheet shows it, whatever of the ward he's on. */
const KEEP_LEVELS: readonly SheetLevel[] = [
  { name: 'Roof', place: WARD_SHEET, floor: 0 },
  { name: 'Second Floor', place: HIGH_SHEET, floor: 0 },
  { name: 'First Floor', place: KEEP_SHEET, floor: 1 },
  { name: 'Ground Floor', place: KEEP_SHEET, floor: 0 },
  { name: 'Cellars', place: CELLAR_SHEET, floor: 0 },
];
