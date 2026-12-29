// How a place the hero walks in describes its own minimap (`Room.map`; ui/placeMinimap.ts draws it): how far it reaches,
// its floors, which of them he's on, the ways out of it and what lights it after dark. The place's own builder makes it,
// so a place built only as it's wanted brings its map with it, and nothing that draws maps names a place.
//
// A floor is painted from the place's data, a part a step (some take a frame's whole time), and may have the engine's own
// picture of it from above laid in (`picture`), as the Homestead's rooms are shown. One that's seen over the floor below it
// on the same picture (a wall's walk over its yard) paints nothing: it says what of that is it (`stands`).
import type { RoomId } from '../data/houses';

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
  /** The floor painted on `c`, in the place's metres, north up: a part a step. */
  paint?(c: CanvasRenderingContext2D, painting: MapPainting): Generator<void, void, undefined>;
  /** The same painted off the page, for one that takes long (`paint` where that comes to null). Never one with a `cut`. */
  aside?(size: MapSize): Promise<MapPictures | null>;
  /** Of a floor that paints nothing: the parts that are it of the picture of the nearest one below that paints. The rest
   *  is dimmed with him up here. */
  stands?(): readonly Path2D[];
  ways: readonly MapWay[];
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
}
