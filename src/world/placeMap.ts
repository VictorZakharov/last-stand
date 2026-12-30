// How a place the hero walks in describes its own minimap (`Room.map`; ui/placeMinimap.ts draws it): how far it reaches,
// its floors, which of them he's on, the ways out of it and what lights it after dark. The place's own builder makes it,
// so a place built only as it's wanted brings its map with it, and nothing that draws maps names a place.
//
// A floor is painted from the place's data, a part a step (some take a frame's whole time), and may have the engine's own
// picture of it from above laid in (`picture`), as the Homestead's rooms are shown. One that's seen over the floor below it
// on the same picture (a wall's walk over its yard) paints nothing: it says what of that is it (`stands`).
import type { Destination } from '../data/doorWays';
import type { RoomId } from '../data/houses';
import type { SheetPainted, SheetView, Words } from '../ui/mapSheetArt';

/** A spot of a place (x, z), in its own metres. */
export type MapSpot = readonly [x: number, z: number];

/** A way out of what the map shows: to another place, or to its other floor. */
export interface MapWay {
  at: MapSpot;
  /** what it's marked as: a stair by the way it goes, a door, or a portal */
  kind: 'up' | 'down' | 'door' | 'portal';
  /** the places come to by it, those past them with them: partners there are marked at it (none: a way within the
   *  place); `else` where it's the way to all the rest */
  to?: readonly (RoomId | 'else')[];
}

/** A light on the map after dark: where, how far its pool reaches (m), and whether it's a fire's or a lamp's. */
export interface MapLight { at: MapSpot; reach: number; fire?: true }

/** What a floor's painter is handed: `metre` px a metre, how far round the place's middle it's painted (`reach`, m), and the
 *  engine's picture of the floor once it's taken, laid by `lay` inside `shape`. */
export interface MapPainting { metre: number; reach: number; pictured: boolean; lay(shape: Path2D): void }

/** The size a floor is painted at: `metre` px a metre, `reach` m round the place's middle, `side` px across. */
export interface MapSize { metre: number; reach: number; side: number }
/** A floor painted: whole, at half its size and at a quarter. */
export type MapPictures = readonly [ImageBitmap, ImageBitmap, ImageBitmap];

/** One floor of a place. */
export interface MapFloor {
  /** The engine's own picture of it from above, cut this high (m over the place's ground): what stands higher is left out. */
  cut?: number;
  /** How high it lies over that ground (m): its picture is taken from as far over it as any floor's, or it's as much too large. */
  high?: number;
  /** The box that picture is laid in, corner to corner: what's drawn of it to be looked at close (`FloorShot`). */
  within?: readonly [MapSpot, MapSpot];
  /** The floor painted on `c`, in the place's metres, north up: a part a step. */
  paint?(c: CanvasRenderingContext2D, painting: MapPainting): Generator<void, void, undefined>;
  /** The same painted off the page, for one that takes long (`paint` where that comes to null). Never one with a `cut`. */
  aside?(size: MapSize): Promise<MapPictures | null>;
  /** Of a floor that paints nothing: the parts that are it of the picture of the nearest one below that paints. The rest
   *  is dimmed with him up here. */
  stands?(): readonly Path2D[];
  ways: readonly MapWay[];
}

/** What a click on the large map does: an object used, walked to first, or a spot walked to; either wherever it is from where he
 *  stands, through each door and stair on the way (game/journey.ts). */
export type SheetGoes = { use: string } | { walk: Destination };
/** How wide and deep a room is (m), and how far past it its name may run, over the building's outer wall: to the east, or to
 *  the west if less than 0. */
export interface SheetRoom { wide: number; deep: number; rim?: number }
/** A name on a place's large map: where it points (the sheet's metres) and what it's for. */
export interface SheetName {
  text: string;
  at: MapSpot;
  goes: SheetGoes;
  /** a room of the floor he's on: named in the middle of it, with nothing pointing, lettered to keep in it */
  room?: SheetRoom;
  /** the places gone into there: a house is drawn before the name, and the partners inside are said under it */
  into?: readonly RoomId[];
}
/** A floor of the place as its minimap has it: its picture, reaching `reach` m round the place's middle. */
export interface FloorPicture { floor: number; picture: CanvasImageSource; reach: number }
/** A floor of the place drawn by the engine to be looked at close (ui/floorShot.ts): which, and its picture, from corner to corner (the
 *  place's metres). The place paints the floor's walls over it itself, at the sheet's own pixels. */
export interface FloorShot { floor: number; picture: CanvasImageSource; from: MapSpot; to: MapSpot }
/** A floor none has a picture of yet, its place not come to: painted from its plan alone. */
export interface FloorPlanned { floor: number; planned: true }
/** A floor as any has it: what a sheet is drawn with. */
export type SheetFloor = FloorPicture | FloorShot | FloorPlanned;
/** A level of the building on a large map, to be looked at from any other: the sheet it's shown on, with one on its floor `floor`. */
export interface SheetLevel { name: string; place: PlaceSheet; floor: number }

/** A place on the large map (M, ui/villageMap.ts): the sheet that's unfolded where he is. Places that lie by one another show
 *  the same land, each with what's its own: indoors, the building's roof is off and the floor he's on is laid in it. */
export interface PlaceSheet {
  /** told by it from any other's */
  id: string;
  title: string;
  view: SheetView;
  /** a spot of the place in the sheet's metres */
  at(x: number, z: number): MapSpot;
  /** its names with him on a floor, the most wanted first: those that find no room on a small screen are left out */
  names(floor: number): readonly SheetName[];
  /** whether the floor he's on is laid in it as his minimap has it (`FloorPicture`) */
  indoors: boolean;
  /** the building in the middle of it whose floors are laid in it, part by part, each corner to corner: what stands beside it
   *  is named off it */
  building?: readonly (readonly [MapSpot, MapSpot])[];
  /** that building's levels, the highest first, and where what's shown of it is said and picked (ui/mapLevels.ts) */
  levels?: { at: MapSpot; all(): readonly SheetLevel[] };
  /** where a click at (x, z) of the sheet's metres sends him, with `floor` shown; null where nobody can go */
  spotAt(x: number, z: number, floor: number): SheetGoes | null;
  /** what else it's drawn from, told apart in a word: painted again as it changes */
  drawnFrom?(): string;
  /** what's painted on the sheet */
  painted(floor: SheetFloor | null): SheetPainted;
  /** The same drawn off the page, lettered in `words`, as the shapes the engine draws it from (ui/sheetAside.ts); null where it can't be. */
  aside?(words: Words, floor: SheetFloor | null): Promise<Uint32Array | null>;
}

/** A place's map. */
export interface PlaceMap {
  /** the circle round all of it that's walked: its middle and its reach (m) */
  round: { x: number; z: number; r: number };
  /** the colour past what's painted */
  outside: string;
  /** its floors, the lowest first */
  floors: readonly MapFloor[];
  /** Which floor feet at a spot are on (`y` m over the place's ground): whole on one, a share of the way between two that
   *  follow one another on a stair. */
  floorAt(x: number, y: number, z: number): number;
  /** What the map is titled at a spot, if not by the place's own name. */
  nameAt?(x: number, y: number, z: number): string | null;
  /** Of a place under the open sky: how far into the night it is, 0 to 1, and what lights it then. */
  night?(): number;
  lights?: readonly MapLight[];
  /** Floor `floor` drawn whole for a picture of it, its folk left out: what's cut away or left out for his own view is
   *  shown while `draw` runs, and put back after. */
  drawnWhole?(floor: number, draw: () => void): void;
  /** the place on the large map (none: no map is unfolded there) */
  sheet?: PlaceSheet;
}
