// The floor he's on as his large map shows it (placeSheets.ts): the engine's picture of its rooms from above (floorShot.ts), finer
// than his minimap has it, drawn once he has stood on it a while and handed to whoever draws the sheet. The one part of a map
// that's a photo and no shape, so the one with a finest size (from the owner, of the minimap's own laid there: "low detail when
// zoomed"). Its walls and doorways are drawn over it as the rest of the map is.
import { perfClock } from '../core/perfClock';
import type { FloorShot, PlaceMap } from '../world/placeMap';
import { dropFloorShot, floorShot, stepFloorShot } from './floorShot';
import { CLOSEST } from './villageMapZoom';

/** the most px a metre it's drawn at: a third of a byte each as the sheet keeps them, 0.5 MB for the keep's largest floor */
const FINEST = 32;
/** how long he has been on it before it's drawn (s): he has just come in, and the workers have the rest of the place to build */
const SETTLED = 1.5;
/** the frames from a piece of it to the next while he's walking about, each a frame of the engine's beside the game's own */
const PIECE_FRAMES = 8;

/** a harness's: `minimaps` leaves the minimap's picture of it in its place */
export const SHEET_FLOOR = { minimaps: false };
/** what a harness reads: how long the last took (ms) */
export const SHEET_FLOOR_WORK = { took: 0 };

/** The floor `of` pictured, or being so: none of it once it can't be, or has been taken. */
let shot: { of: string; picture: FloorShot | null; taking: boolean } | null = null;
/** the frames to its next piece */
let toPiece = 0;

/** What's drawn of it let go of. */
export function letFloorGo(): void {
  if (!shot) return;
  if (shot.taking) dropFloorShot();
  shot = null;
}

/** Whether floor `nth` of `map` is pictured by the engine at all. */
const isPictured = (map: PlaceMap, nth: number): boolean => !!map.floors[nth].within && map.floors[nth].cut !== undefined;

/** Whether the floor `of` is to come finer than his minimap has it. */
export const isFloorToCome = (map: PlaceMap, nth: number, of: string): boolean =>
  !SHEET_FLOOR.minimaps && isPictured(map, nth) && (shot?.of !== of || shot.taking || !!shot.picture);

/** The floor `of` as it's drawn for the sheet, once it is. */
export const floorDrawn = (of: string): FloorShot | null => (shot?.of === of ? shot.picture : null);
/** It's in the sheet now, and let go of: 4 MB. */
export function floorTaken(of: string): void {
  if (shot?.of === of) shot.picture = null;
}

/** A frame of it: floor `nth` of `map` drawn for a sheet `across` m wide, him on it for `since` s, or the map lying `open`. */
export function stepSheetFloor(map: PlaceMap, nth: number, of: string, across: number, since: number, open: boolean): void {
  if (shot?.of !== of) {
    if (!open && since < SETTLED) return;
    letFloorGo();
    void draw(map, nth, of, across);
  }
  if (open || --toPiece <= 0) {
    toPiece = PIECE_FRAMES;
    stepFloorShot();
  }
}

/** It drawn, at as many px a metre as this screen shows brought closest. */
async function draw(map: PlaceMap, nth: number, of: string, across: number): Promise<void> {
  const mine: NonNullable<typeof shot> = { of, picture: null, taking: true }, from = perfClock.now();
  shot = mine;
  const metre = Math.min(FINEST, (innerWidth * (devicePixelRatio || 1) * CLOSEST) / across);
  const picture = await floorShot(map, nth, metre);
  mine.taking = false;
  if (shot !== mine) return;
  mine.picture = picture;
  SHEET_FLOOR_WORK.took = perfClock.now() - from;
}
