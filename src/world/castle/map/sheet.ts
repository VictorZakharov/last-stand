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
import { drawnOutside } from '../../../ui/sheetAside';
import type { SheetAsk } from '../../../ui/sheetTold';
import type { PlaceSheet, SheetGoes, SheetName } from '../../placeMap';
import type { KeepPlace } from './keepFloors';
import { CELLAR_ROOM_NAMES, GALLERIES, HIGH_ROOM_NAMES, KEEP_ROOM_NAMES } from './names';
import { highwarden, SHEET_TITLE, SHEET_VIEW } from './sheetPaint';

/** What the worker is asked besides: where the ward's lamps stand, and the place whose floor is laid in the keep. */
export interface WardAsk extends SheetAsk { lamps: readonly Spot[]; place: string }

/** the ward's floor that's the keep's roof (wardMap.ts), which no way leads down from but the keep's own stair */
const ROOF = 2;

/** a place against a wall: named `named` m out from its back, walked to `walked` m out */
const before = (frame: Frame, named: number, walked: number): { at: Spot; goes: SheetGoes } =>
  ({ at: inFrame(frame, 0, named), goes: { walk: inFrame(frame, 0, walked) } });

/** a name as a map letters it, the village's among them: Library, not The Library */
const lettered = (called: string): string => called.replace(/^The /, '');

/** The castle out of doors, the most wanted first. */
const OUTSIDE: readonly SheetName[] = [
  { text: "Wayfarer's Arch", at: [ARCH.x, ARCH.z], goes: { use: 'castleOut' } },
  { text: "Marshal's Garden", at: [GARDEN.x, GARDEN.z], goes: { walk: byFountain(-(RING.from + RING.to) / 2, 0) } },
  { text: 'Smithy', ...before(PLACES.smithy, 2, 6.8) },
  { text: 'Stable', ...before(PLACES.stable, STABLE_DEEP / 2, STABLE_DEEP + 1.4) },
  { text: 'Gatehouse', at: [GATE.x, GATE.z], goes: { walk: [GATE.x, GATE.z - GATE.deep - 2.6] } },
  { text: 'Training Ground', at: [PLACES.sand.x, PLACES.sand.z], goes: { walk: [PLACES.sand.x + SAND_R + 1.2, PLACES.sand.z] } },
  { text: 'Watch-fire', at: [PLACES.fire.x, PLACES.fire.z], goes: { walk: [PLACES.fire.x, PLACES.fire.z + 2.6] } },
  { text: 'Mews', ...before(PLACES.mews, 1.6, 5) },
  { text: 'Kitchen Yard', at: [PLACES.cauldron.x, PLACES.cauldron.z], goes: { walk: [PLACES.cauldron.x + 3, PLACES.cauldron.z + 1.6] } },
  { text: 'Barracks', ...before(PLACES.barracks, 2, 6) },
  // (over both their stalls: between them it hid the nearer)
  { text: 'Traders', at: [13.5, 4.4], goes: { walk: [10.4, 9] } },
  { text: "Archers' Range", at: inFrame(PLACES.range, 0, 3), goes: { walk: inFrame(PLACES.range, 0, 13) } },
  { text: 'Orchard', at: [PLACES.orchard.x, PLACES.orchard.z], goes: { walk: [PLACES.orchard.x - 2, PLACES.orchard.z + 2.4] } },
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
/** Which floor of the keep is shown, said over its north wall. */
const floorSaid = (text: string): SheetName => ({ text, at: [KEEP.x, KEEP.z - INSIDE.z - 2] });

type Sheeted = Pick<PlaceSheet, 'id' | 'names' | 'at' | 'indoors'>;
/** The sheet as a place of the castle's has it; the ward's lamps stand on it where they're told. */
const sheetOf = (place: Sheeted, lamps: readonly Spot[]): PlaceSheet => ({
  title: SHEET_TITLE, view: SHEET_VIEW, building: BUILDING, ...place,
  painted: (floor) => highwarden(lamps, floor && { ...floor, place: place.id as KeepPlace }),
  async aside(words, floor) {
    const picture = floor && await createImageBitmap(floor.picture as HTMLCanvasElement);
    const ask: WardAsk = { words, lamps, floor: floor && { ...floor, picture: picture! }, place: place.id };
    return drawnOutside(() => new Worker(new URL('./sheet.worker.ts', import.meta.url), { type: 'module' }), ask,
      picture ? [picture] : []);
  },
});
/** the ward's lamps, told as it's built: he comes to the keep through it */
let wardLamps: readonly Spot[] = [];

/** The ward's. Up on the keep's roof all of it is come to by the roof's own stair. */
export function wardSheet(lamps: readonly Spot[]): PlaceSheet {
  wardLamps = lamps;
  const names = [THE_KEEP, ...OUTSIDE];
  const fromRoof = [floorSaid('Roof'), ...names.map((name): SheetName => ({ ...name, goes: { use: 'castleRoofHatch' } }))];
  return sheetOf({ id: 'castle', at: (x, z) => [x, z], indoors: false, names: (floor) => (floor === ROOF ? fromRoof : names) }, lamps);
}

/** A floor of the keep: its plan, which storey of it, what its rooms are called and how high it is over its place's own. */
interface Storey<Id extends string> { plan: FloorPlan<Id>; up?: true; called: Readonly<Record<Id, string>>; high?: number }
/** how far a name may run over the keep's outer wall (m), and a room's own way there */
const RIM = KEEP.half - INSIDE.x - 0.2;
const rimOf = (west: number, east: number): number => (west <= -INSIDE.x ? -RIM : east >= INSIDE.x ? RIM : 0);
/** the galleries go round the hall: named and walked to over its lower end */
const OVER_HALL: Spot = [0, (UPPER.bridge[0] + UPPER.bridge[1]) / 2];

function roomsOf<Id extends string>({ plan, up, called, high = 0 }: Storey<Id>): SheetName[] {
  return plan.rooms.filter((room) => room.up === !!up).map((room): SheetName => {
    const [x, z] = [(room.west + room.east) / 2, (room.north + room.south) / 2];
    return { text: lettered(called[room.id]), at: [KEEP.x + x, KEEP.z + z], goes: { walk: [x, z], up: high },
      room: { wide: room.east - room.west, deep: room.south - room.north, rim: rimOf(room.west, room.east) } };
  });
}
/** the cells and the passage before them, by one name: four lay on one another, over all there was to see of them */
const CELLS = ((): SheetName => {
  const { gaol } = CELLAR_ROOMS;
  const [north, wide] = [(gaol.north + gaol.south) / 2, INSIDE.x - gaol.west];
  return { text: lettered(CELLAR_ROOM_NAMES.gaol), at: [KEEP.x + gaol.west + wide / 2, KEEP.z + north],
    goes: { walk: [(gaol.west + gaol.east) / 2, north] }, room: { wide, deep: gaol.south - gaol.north, rim: RIM } };
})();
const IN_CELLS: readonly string[] = [CELLAR_ROOM_NAMES.gaol, CELLAR_ROOM_NAMES.cellMiddle, CELLAR_ROOM_NAMES.cellNorth, CELLAR_ROOM_NAMES.cellSouth].map(lettered);

/** A place of the keep's: its floors, and the way out of it that leads on to the ward. */
function insideSheet(id: KeepPlace, wayOut: string, floors: readonly (readonly SheetName[])[]): PlaceSheet {
  const outside = OUTSIDE.map((name): SheetName => ({ ...name, goes: { use: wayOut } }));
  const names = floors.map((rooms) => [...rooms, ...outside]);
  return sheetOf({ id, at: (x, z) => [KEEP.x + x, KEEP.z + z], indoors: true, names: (floor) => names[floor] }, wardLamps);
}

export const keepSheet = (): PlaceSheet => insideSheet('castleKeep', 'castleKeepOut', [
  [floorSaid('Ground Floor'), ...roomsOf({ plan: KEEP_PLAN, called: KEEP_ROOM_NAMES })],
  [
    floorSaid('First Floor'),
    { text: lettered(GALLERIES), at: [KEEP.x + OVER_HALL[0], KEEP.z + OVER_HALL[1]], goes: { walk: OVER_HALL, up: UPPER.top },
      room: { wide: KEEP_ROOMS.hall.east - KEEP_ROOMS.hall.west, deep: UPPER.bridge[1] - UPPER.bridge[0] } },
    // (seen down through the galleries, dark: with no name it read as a room not found yet)
    { text: 'Hall Below', at: [KEEP.x, KEEP.z + (UPPER.north + UPPER.bridge[0]) / 2], goes: { walk: [0, 0] },
      room: { wide: UPPER.edge * 2, deep: UPPER.bridge[0] - UPPER.north } },
    ...roomsOf({ plan: KEEP_PLAN, up: true, called: KEEP_ROOM_NAMES, high: UPPER.top }),
  ],
]);
export const highSheet = (): PlaceSheet => insideSheet('castleHigh', 'castleHighOut', [
  [floorSaid('Second Floor'), ...roomsOf({ plan: HIGH_PLAN, called: HIGH_ROOM_NAMES })],
]);
export const cellarSheet = (): PlaceSheet => insideSheet('castleCellars', 'castleCellarsOut', [
  [floorSaid('Cellars'), CELLS, ...roomsOf({ plan: CELLAR_PLAN, called: CELLAR_ROOM_NAMES }).filter(({ text }) => !IN_CELLS.includes(text))],
]);
