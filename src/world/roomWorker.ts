// A house's room built in a worker of its own (roomBuild.worker.ts, #1506), made again on the page a slice of time a
// piece (`unpackSteps`), and what its build left in its modules' stores kept here (carriers.ts). The page then
// finishes it as any room the builder left unfinished (`finishSteps`, roomFinish.ts: its hearths lit, its wall
// sealed, its folk and updaters made).
import type { RoomId } from '../data/houses';
import { perfClock } from '../core/perfClock';
import { mapOfRecipe } from '../core/textures';
import { keepCarried, toldNow, type Told } from './roomPack/carriers';
import { pictureKept } from '../core/keptPictures';
import type { PackedValue, PictureKey } from './roomPack/pack';
import { picturesOf, unpackSteps } from './roomPack/unpack';
import type { Unfinished } from './roomFinish';
import { markRoom } from './roomMarks';
import { pieceIn } from './pieceNamed';

/** What the page asks of a room's worker: to load a house's builder ahead, or to build its room, told what the page
 *  says a build reads. */
/** The address of the stylesheet that gives the page its typefaces, which a room's worker loads its own from
 *  (roomPack/fonts.ts). */
export function fontSheet(): string | null {
  const link = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]');
  return link?.href ?? null;
}

/** What the page asks of a room's worker, with the stylesheet of the page's typefaces (`fontSheet`). */
export type RoomAsk = { load: RoomId; fonts: string | null } | { build: RoomId; told: Told; fonts: string | null };

/** What the worker hands back: the room and its stores packed, and its times (ms); or why it failed. */
export type RoomBuilt = RoomCrossed | { failed: string; crossed?: undefined };
/** A step the worker reached on its way (`fonts loaded`, `built`...), marked on the page's timeline as it comes. */
export interface RoomStep { step: string }
/** The room and its stores packed, and its times (ms): its build and packing, and the page's read and wait. */
export interface RoomCrossed {
  crossed: PackedValue; fontsMs: number; buildMs: number; packMs: number; receivedMs?: number; waitedMs?: number;
  failed?: undefined;
}

/** the houses whose rooms are built in a worker (each builder held by the worker-imports gate) */
// sorted
export const BUILT_APART: ReadonlySet<RoomId> = new Set<RoomId>([
  'apiary',
  'dyehouse',
  'gardener',
  'home',
  'library',
  'merchant',
  'orchard',
  'pottery',
  'records',
  'tavern',
  'trials',
  'trialsDeep',
]);

/** each room's build in its worker as last timed (ms): its build, its packing, the page's wait for it from the
 *  worker's start (its modules' load with them), its message read and its unpacking on the page */
export interface ApartTimes {
  fontsMs: number; buildMs: number; packMs: number; receivedMs: number; waitedMs: number; unpackMs: number;
}
export const APART_TIMED: Partial<Record<RoomId, ApartTimes>> = {};

/** A build's stream of random numbers, left in its worker: what finishes a room draws from its own. */
function streamLeft(): number {
  throw new Error('a room built in a worker left its stream of random numbers there: draw from one of your own');
}

/** The page's own picture a worker named: a map by its recipe, or a picture kept by its name. */
const pageOwnPicture = (key: PictureKey): object => ('kept' in key ? pictureKept(key.kept) : mapOfRecipe(key));

/** the workers started ahead of a build, by the room each loads the builder of; one build a worker. A house of two
 *  rooms has one for each: with one spare, the Homestead's living room took it and its Hall of Records' worker was
 *  started cold as the hold began, loading its modules then, the long pole of its opening (#1506). */
const spares = new Map<RoomId, Worker>();

const startWorker = (): Worker => new Worker(new URL('./roomBuild.worker.ts', import.meta.url), { type: 'module' });

/** A worker ready for house `id`'s room, its builder loading (as the hero nears its door: game/roomsAhead.ts
 *  `roomsNear`), if it's built in one: none started twice. */
export function readyRoomWorker(id: RoomId): void {
  if (!BUILT_APART.has(id) || spares.has(id)) return;
  const worker = startWorker();
  spares.set(id, worker);
  const ask: RoomAsk = { load: id, fonts: fontSheet() };
  worker.postMessage(ask);
}

/** The spare worker for room `id`, else any spare, else none: taken (a spare builds once). */
function takeSpare(id: RoomId): Worker | null {
  const at = spares.has(id) ? id : spares.keys().next().value;
  if (at === undefined) return null;
  const worker = spares.get(at)!;
  spares.delete(at);
  return worker;
}

/** a build under way in a worker: its result, and the worker, to stop if it's let go first */
interface Building { result: Promise<RoomBuilt>; worker: Worker }

/** House `id`'s room built in a worker (the spare, else one started now): begun at once, its result a promise. */
function buildApart(id: RoomId): Building {
  const spawned = perfClock.now();
  const worker = takeSpare(id) ?? startWorker();
  const result = new Promise<RoomBuilt>((resolve) => {
    worker.onmessage = (event: MessageEvent<RoomBuilt | RoomStep>) => {
      if ('step' in event.data) {
        markRoom(id, `worker: ${event.data.step}`);
        return;
      }
      // (the message is made here as it's first read: timed, as it's a task of the page's)
      const from = perfClock.now();
      const data = event.data;
      if (data.failed === undefined) {
        data.receivedMs = perfClock.now() - from;
        data.waitedMs = from - spawned;
      }
      resolve(data);
    };
    worker.onerror = (event) => resolve({ failed: event.message || 'the worker failed to load' });
    const ask: RoomAsk = { build: id, told: toldNow(), fonts: fontSheet() };
    worker.postMessage(ask);
  }).finally(() => worker.terminate());
  return { result, worker };
}

/** the builds begun ahead of their steps, by room (`beginApart`) */
const begun = new Map<RoomId, Building>();

/** House `id`'s room's build begun in its worker now, if it's built in one, for its steps to take up
 *  (`apartSteps`): a house of two rooms begins both as its hold begins, where its second room's worker waited for
 *  the first room to be finished, the Homestead's hold 1.2 s longer than main's (#1506). */
export function beginApart(id: RoomId): void {
  if (BUILT_APART.has(id) && !begun.has(id)) begun.set(id, buildApart(id));
}

/** Room `id`'s build begun ahead of its steps let go, its worker stopped (he walked off the door it was begun at:
 *  game/roomsAhead.ts `roomAtDoor`): nothing of it reached the page but what its worker sent. */
export function letGoApart(id: RoomId): void {
  const building = begun.get(id);
  if (!building) return;
  begun.delete(id);
  building.worker.terminate();
}

/** House `id`'s room as its worker built it, left to finish: the worker waited for (a promise yielded), then made
 *  again here a slice a piece. */
export function* apartSteps(id: RoomId): Generator<void | PromiseLike<unknown>, Unfinished, undefined> {
  let answer: RoomBuilt | null = null;
  pieceIn(`${id}: its worker asked`);
  const building = (begun.get(id) ?? buildApart(id)).result;
  begun.delete(id);
  yield building.then((built) => { answer = built; });
  const built = answer as RoomBuilt | null;
  if (!built || built.failed !== undefined) {
    throw new Error(`room "${id}" wasn't built in its worker: ${built?.failed}`);
  }
  const ms = (value: number): string => `${Math.round(value)} ms`;
  markRoom(id, `worker answered (its fonts ${ms(built.fontsMs)}, built ${ms(built.buildMs)}, `
    + `packed ${ms(built.packMs)})`);
  // (its painted canvases made bitmaps here, off the page's thread: `Painted` in roomPack/pack.ts)
  let bitmaps: ImageBitmap[] = [];
  pieceIn(`${id}: its pictures`);
  yield picturesOf(built.crossed).then((made) => { bitmaps = made; });
  markRoom(id, 'pictures made');
  // (its pieces' own time summed, the frames between left out)
  let unpackMs = 0;
  pieceIn(`${id}: unpacked`);
  const unpacking = unpackSteps(built.crossed, bitmaps, pageOwnPicture);
  const piece = () => {
    const from = perfClock.now();
    const step = unpacking.next();
    unpackMs += perfClock.now() - from;
    return step;
  };
  let next = piece();
  while (!next.done) {
    yield;
    next = piece();
  }
  const { made, carried } = next.value as { made: Unfinished; carried: Record<string, unknown> };
  if (!('laid' in made)) made.b.rng = streamLeft;
  yield;
  pieceIn(`${id}: what it carried kept`);
  keepCarried(carried);
  markRoom(id, 'unpacked');
  APART_TIMED[id] = {
    fontsMs: built.fontsMs, buildMs: built.buildMs, packMs: built.packMs, receivedMs: built.receivedMs ?? 0, waitedMs: built.waitedMs ?? 0,
    unpackMs,
  };
  return made;
}
