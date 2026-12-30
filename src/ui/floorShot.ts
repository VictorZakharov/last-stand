// A floor of the place he's in as the large map brought closer shows it (placeSheetFine.ts): the engine's picture from straight
// above, taken again at as many px a metre as that sheet has. The minimap's (placeMinimap.ts) has 16, and laid on a sheet
// brought three times closer a rug was a blur beside walls ruled sharp (from the owner: "low detail when zoomed"). Where one
// frame hasn't the pixels it's drawn in pieces, a frame each beside a frame of the game's, each an even part of the one view.
import { Vec2 } from '../engine/api/index.ts';
import { frameApart, sceneSize } from '../core/renderer';
import type { FloorShot, MapSpot, PlaceMap } from '../world/placeMap';
import type { PicturePiece } from './evenLight';
import { cameraOver, withoutBodies } from './roomShot';
import { piecesRead } from './squareRead';

/** the most pieces it's drawn in, each way */
const PIECES_MOST = 2;

type Ask = NonNullable<typeof frameApart.take>;
/** A picture being taken: its asks still to be drawn, the one waiting for its frame, its pieces so far. */
interface Taking {
  asks: Ask[];
  waiting: Ask | null;
  pieces: Promise<PicturePiece>[];
  done(pieces: Promise<PicturePiece>[] | null): void;
}
let taking: Taking | null = null;
const scene = new Vec2();

/** `draw` run as floor `nth` of `map` is pictured: nobody on it, and all of it there. */
export const floorAlone = (map: PlaceMap, nth: number, draw: () => void): void =>
  withoutBodies(() => (map.drawnWhole ? map.drawnWhole(nth, draw) : draw()));

/** A frame's share of what's being taken: the next piece asked for once the last is drawn. */
export function stepFloorShot(): void {
  // (another's picture first, and one a frame dropped is asked for again)
  if (!taking || frameApart.take || frameApart.coming) return;
  taking.waiting = taking.asks[0];
  frameApart.take = taking.waiting;
}

/** What's being taken let go of. */
export function dropFloorShot(): void {
  if (!taking) return;
  if (frameApart.take === taking.waiting) frameApart.take = null;
  const { done, pieces } = taking;
  taking = null;
  for (const piece of pieces) void piece.then(({ snapshot }) => snapshot.close(), () => {});
  done(null);
}

/** Floor `nth` of `map` pictured at `metre` px a metre, or as near as it's drawn at; null where it has no picture, or it's let go of. */
export async function floorShot(map: PlaceMap, nth: number, metre: number): Promise<FloorShot | null> {
  const { cut, high, within } = map.floors[nth];
  if (cut === undefined || !within) return null;
  dropFloorShot();
  const [[west, north], [east, south]] = within, [x, z] = [(west + east) / 2, (north + south) / 2];
  // (all of the box in the view, which is the window's shape)
  const { aspect } = cameraOver(x, z, 1, cut);
  const [deep, wide] = [Math.max(south - north, (east - west) / aspect), Math.max(east - west, (south - north) * aspect)];
  const drawn = sceneSize(scene).y / deep, each = Math.min(PIECES_MOST, Math.max(1, Math.ceil(metre / drawn)));
  const share = Math.min(metre, drawn * each) / each;
  const [w, h] = [Math.round(wide * share), Math.round(deep * share)];
  const taken = await new Promise<Promise<PicturePiece>[] | null>((done) => {
    const mine: Taking = { asks: [], waiting: null, pieces: [], done };
    for (let piece = 0; piece < each * each; piece++) {
      const [column, row] = [piece % each, Math.floor(piece / each)];
      const camera = cameraOver(x, z, (deep / 2) * Math.min(1, aspect), cut, high);
      if (each > 1) camera.setViewOffset(aspect * each, each, column * aspect, row, aspect, 1);
      mine.asks.push({
        camera, sceneAlone: true, whole: true,
        around: (draw) => floorAlone(map, nth, draw),
        drawn(engine) {
          if (taking !== mine) return;
          const picture = createImageBitmap(engine, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
          mine.pieces.push(picture.then((snapshot) => ({ snapshot, x: column * w, y: row * h })));
          mine.asks.shift();
          if (mine.asks.length) return;
          taking = null;
          done(mine.pieces);
        },
      });
    }
    taking = mine;
  });
  if (!taken) return null;
  try {
    const picture = await piecesRead(await Promise.all(taken), w * each, h * each, share * each);
    const [from, to]: MapSpot[] = [[x - wide / 2, z - deep / 2], [x + wide / 2, z + deep / 2]];
    return picture && { floor: nth, picture, from, to };
  } catch {
    return null;
  }
}
