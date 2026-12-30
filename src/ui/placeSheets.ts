// The large maps, for ui/villageMap.ts to unfold: the village's (villageMapArt.ts), and that of a place that describes its own
// (`PlaceMap.sheet`, world/placeMap.ts: Highwarden's). Each is kept as the shapes it's drawn from (sheetAside.ts), which the GPU
// draws at any size: about 1 MB, whatever the screen and however close it's brought (kept as their pixels they were 127 MB there;
// from the owner: "but its vector graphics"). A map is there the moment it's asked for ("it should be instant"), so each is drawn
// while he's about in its place, and till it is, or while his floor has changed, the best there is stands in for it (`sheetFor`):
// the same land with another floor laid in it or as it's seen out of doors, else the bare parchment. A worker draws it; where no
// worker can, the page does, a few ms a frame. Indoors the floor he's on is laid in it, as his minimap has it and then finer
// (sheetFloor.ts), so it's drawn again as he comes to another. Kept: the village's, and those of the land he's in, a level each. Another
// level of the building looked at (mapLevels.ts) is the one drawn as he was on it, furnished; one he hasn't been on is painted from
// its plan alone, no place built for it, and kept while the map is open, with the one over it and the one under it painted ahead.
import { perfClock } from '../core/perfClock';
import { G } from '../state';
import type { PlaceMap, PlaceSheet, SheetFloor } from '../world/placeMap';
import { drawBareSheet, wordsOf, type SheetView, type Words } from './mapSheetArt';
import { levelsBeside, type OnSheet } from './mapLevels';
import { floorPicture, placeMapHere, stepPlaceMap } from './placeMinimap';
import { drawnAsShapes, sheetAsShapes } from './sheetAside';
import { floorInPixels, madeAtOnce } from './sheetTold';
import { floorDrawn, floorTaken, isFloorToCome, letFloorGo, stepSheetFloor } from './sheetFloor';
import { bareAside, VILLAGE_SHEET } from './villageMapArt';

/** how long he's been where he is before his map is drawn ahead (s): the place has only just been stood round him */
const SETTLED = 0.4;
/** how long a frame gives the drawing where the page does it (ms) */
const SLICE_MS = 4;
/** the logical cores at which his floor is drawn finer ahead: on fewer, once he has opened a map */
const CORES = 6;

/** A sheet as the engine draws it, and what tells it from any other. */
export interface SheetPicture { key: string; shapes: Uint32Array | null }
/** How finely his floor lies in it: the paving alone till its picture's taken, as his minimap has it, or drawn for it. */
const Floor = { Plain: 0, Minimaps: 1, Drawn: 2 } as const;
type Fineness = (typeof Floor)[keyof typeof Floor];
/** A sheet to be drawn: `of`, what's on it, and how finely; `looked`: he isn't on it, only looking at it. */
interface Wanted extends OnSheet { of: string; fine: Fineness; laid: SheetFloor | null; looked?: true }
/** A place's map as drawn. */
interface KeptSheet extends SheetPicture, OnSheet { of: string; fine: Fineness; looked?: true }

/** a harness's: `aside` off, no worker draws one, as where none can; `held` keeps any from being drawn, drawn on or taken from its
 *  worker; `shut` leaves the floor he's on out of it; `waits` leaves a floor with nothing painted to the minimap */
export const PLACE_SHEET = { aside: true, held: false, shut: false, waits: false };
/** what a harness reads: sheets drawn, those of them by a worker, how long the last took and the longest the page was kept in one go
 *  (ms), and whether none is being drawn or wanted */
export const PLACE_SHEET_WORK = { painted: 0, aside: 0, took: 0, longest: 0, idle: true };

/** what the bare parchment's key is */
const BARE = 'bare';
/** the sheets kept, the last drawn first */
let kept: KeptSheet[] = [];
/** the parchment with nothing on it yet: none till it's asked for, and no shapes till it's drawn */
let bare: SheetPicture | null = null;
/** the drawing under way: when it began, the page's share of it where the page draws it, and what a worker drew */
let under: { wanted: Wanted; from: number; steps: Generator<void, Uint32Array, undefined> | null; aside: Uint32Array | null } | null = null;
/** the place he's in, the floor he's on, and how long he's been there (s); whether he has opened a map at all */
let at: { place: PlaceSheet; floor: number; since: number } | null = null, opened = false;
/** each land's letters, traced once */
const letters = new WeakMap<SheetView, Words>();

/** The large map of the place he's in, where it has one of its own. */
export const placeSheetHere = (): PlaceSheet | null => placeMapHere()?.sheet ?? null;

/** The large map of where he is: the place's own, or the village's. */
export const sheetHere = (): PlaceSheet => placeSheetHere() ?? VILLAGE_SHEET;

/** The floor of `map` he's on. */
export function floorHere(map: PlaceMap | null = placeMapHere()): number {
  const feet = G.player?.obj?.position;
  if (!map || !feet) return 0;
  return Math.min(map.floors.length - 1, Math.max(0, Math.round(map.floorAt(feet.x, feet.y, feet.z))));
}

/** A harness's: every map drawn let go, to be drawn afresh. */
export function forgetPlaceSheet(): void {
  kept = [];
  under = null;
  letFloorGo();
}

/** whether `sheet` is of `place`, with `floor` of it laid in where it has its floors laid in */
const isOf = (sheet: KeptSheet, place: PlaceSheet, floor: number): boolean =>
  sheet.place.id === place.id && (!place.indoors || sheet.floor === floor);

/** `place`'s map with him on `floor`, there at once: its own, else the best there is till that's drawn. */
export function sheetFor(place: PlaceSheet, floor: number): SheetPicture {
  return kept.find((sheet) => isOf(sheet, place, floor))
    // (climbing a stair with it open, the floor he's left till the next is drawn: the roof isn't put on between them)
    // (never one he only looked at: gone back from before his own was drawn, it lay under his own floor's names)
    ?? kept.find((sheet) => !sheet.looked && sheet.place.view === place.view && sheet.place.indoors === place.indoors)
    ?? kept.find((sheet) => !sheet.looked && sheet.place.view === place.view)
    ?? bareHere();
}

/** Whether `on`'s own sheet is drawn. */
export const isSheetDrawn = ({ place, floor }: OnSheet): boolean => kept.some((sheet) => isOf(sheet, place, floor));

/** Whether the sheet `key` is the bare parchment. */
export const isBare = (key?: string): boolean => !!key?.startsWith(BARE);

/** The parchment with nothing on it yet, asked for once. */
function bareHere(): SheetPicture {
  if (!bare) {
    bare = { key: `${BARE} to come`, shapes: null };
    void (PLACE_SHEET.aside ? bareAside() : Promise.resolve(null)).then((shapes) => {
      bare = { key: BARE, shapes: shapes ?? madeAtOnce(drawnAsShapes(drawBareSheet)) };
    });
  }
  return bare;
}

/** what tells `place`'s sheet with `floor` of it laid in from any other */
const nameOf = ({ place, floor }: OnSheet): string =>
  `${place.id} ${place.indoors ? floor : 'all'} ${place.drawnFrom?.() ?? ''}${PLACE_SHEET.shut ? ' shut' : ''}`;

/** A level of the building he only looks at: from its plan, as his minimap has no picture of it. */
const lookedAt = ({ place, floor }: OnSheet): Wanted => ({
  place, floor, of: nameOf({ place, floor }), looked: true,
  ...(place.indoors ? { fine: Floor.Plain, laid: { floor, planned: true } } : { fine: Floor.Minimaps, laid: null }),
});

/** What there is to draw for him now; null till the floor he's on has been painted for his minimap. */
function wantedNow(map: PlaceMap | null, place: PlaceSheet, floor: number): Wanted | null {
  const laid = map && place.indoors ? floorPicture(map, floor) : null;
  if (place.indoors && !laid) return null;
  const of = nameOf({ place, floor });
  const drawn = laid?.whole ? floorDrawn(of) : null;
  const fine = drawn ? Floor.Drawn : laid && !laid.whole ? Floor.Plain : Floor.Minimaps;
  return { place, floor, of, fine, laid: PLACE_SHEET.shut ? null : drawn ?? laid };
}

/** The land's letters, traced from the page's own face of them once that has come, or been found not to: a word at a time, the
 *  page let go between. */
async function lettersOf(place: PlaceSheet): Promise<Words> {
  await document.fonts.load('700 20px Cinzel').catch(() => null);
  const traced = letters.get(place.view);
  if (traced) return traced;
  const tracing = wordsOf(place.painted(null));
  for (;;) {
    const from = perfClock.now();
    const { done, value } = tracing.next();
    keptFrom(from);
    if (done) {
      letters.set(place.view, value);
      return value;
    }
    await new Promise((resolve) => { setTimeout(resolve); });
  }
}

/** `level`'s sheet begun, unless it's kept as it is. Whether it was. */
function startLevel(level: OnSheet): boolean {
  const wanted = lookedAt(level);
  if (kept.some(({ of, fine }) => of === wanted.of && fine >= wanted.fine)) return false;
  startOn(wanted);
  return true;
}

/** A frame of the drawing: begun once he's settled where he is, or at once with his map asked for (`asked`); a level of the building he
 *  looks at from another (`looked`) before all. */
export function stepPlaceSheet(dt: number, asked: boolean, looked: OnSheet | null = null): void {
  const map = placeMapHere(), place = sheetHere(), floor = floorHere(map);
  if (at?.place !== place || at.floor !== floor) {
    at = { place, floor, since: 0 };
    kept = kept.filter((sheet) => sheet.place === VILLAGE_SHEET || sheet.place.view === place.view);
  }
  at.since += dt;
  opened ||= asked;
  if (!asked && kept.some((sheet) => sheet.looked)) kept = kept.filter((sheet) => !sheet.looked);
  PLACE_SHEET_WORK.idle = false;
  if (PLACE_SHEET.held) return;
  if (under) {
    drawOn(under);
    return;
  }
  if (!asked && at.since < SETTLED) return;
  if (looked) {
    PLACE_SHEET_WORK.idle = !startLevel(looked) && !levelsBeside(looked).some(startLevel);
    return;
  }
  const wanted = wantedNow(map, place, floor);
  // (the minimap paints his floor, and is put away while the map is open: opened as he walked in, or a stair climbed with it
  // open, a floor with nothing painted yet never came)
  if (map && asked && (wanted ? wanted.fine === Floor.Plain : !PLACE_SHEET.waits)) stepPlaceMap(map);
  const drawn = !!wanted && kept.some(({ of, fine }) => of === wanted.of && fine >= wanted.fine);
  if (wanted && !drawn && (asked || wanted.fine > Floor.Plain)) return startOn(wanted);
  const finer = drawn && stepFloor(map, wanted!, asked);
  const done = drawn && wanted!.fine > Floor.Plain && !finer;
  PLACE_SHEET_WORK.idle = done && !(asked && levelsBeside(at).some(startLevel));
}

/** The floor of `wanted`, whose sheet is drawn, drawn finer for it. Whether that's to come. */
function stepFloor(map: PlaceMap | null, { place, floor, of, fine }: Wanted, asked: boolean): boolean {
  if (!map || !place.indoors || fine === Floor.Plain || PLACE_SHEET.shut) {
    letFloorGo();
    return false;
  }
  if (kept.some((sheet) => sheet.of === of && sheet.fine === Floor.Drawn) || !isFloorToCome(map, floor, of)) return false;
  if (opened || navigator.hardwareConcurrency >= CORES) {
    stepSheetFloor(map, floor, of, place.view.x1 - place.view.x0, at!.since, asked);
  }
  return true;
}

/** The village's map begun under the loading screen, as soon as what's drawn on it stands, and the bare parchment. */
export function drawVillageAhead(): void {
  bareHere();
  const wanted = wantedNow(null, VILLAGE_SHEET, 0);
  if (wanted && !under && !kept.some(({ of }) => of === wanted.of)) startOn(wanted);
}

/** `wanted`'s drawing begun: by a worker, or else set going on the page. */
function startOn(wanted: Wanted): void {
  const mine = under = { wanted, from: perfClock.now(), steps: null, aside: null } as NonNullable<typeof under>;
  void (async () => {
    const { place, laid } = wanted, words = await lettersOf(place);
    const shapes = PLACE_SHEET.aside && place.aside ? await place.aside(words, laid).catch(() => null) : null;
    // (a harness may have let it go meanwhile)
    if (under !== mine) return;
    if (!shapes) {
      mine.steps = drawnHere(wanted, words);
      return;
    }
    PLACE_SHEET_WORK.aside++;
    mine.aside = shapes;
  })();
}

/** The sheet drawn on the page. */
function* drawnHere({ place, laid }: Wanted, words: Words): Generator<void, Uint32Array, undefined> {
  const floor = laid && floorInPixels(laid);
  yield;
  return yield* sheetAsShapes(() => place.painted(floor), words);
}

/** A frame's share of the page's part. */
function drawOn(mine: NonNullable<typeof under>): void {
  if (mine.aside) keep(mine, mine.aside);
  if (!mine.steps) return;
  const from = perfClock.now();
  do {
    const { done, value } = mine.steps.next();
    if (done) keep(mine, value);
  } while (under && perfClock.now() - from < SLICE_MS);
  keptFrom(from);
}

/** The page kept since `from`, for a harness. */
function keptFrom(from: number): void {
  PLACE_SHEET_WORK.longest = Math.max(PLACE_SHEET_WORK.longest, perfClock.now() - from);
}

/** The drawing under way done: its `shapes` kept in the place of any other of the same. */
function keep({ wanted: { place, floor, of, fine, looked }, from }: NonNullable<typeof under>, shapes: Uint32Array): void {
  // (each level he's been on stays while he's in this land: looked at from another it was bare rooms again)
  kept = [{ place, floor, of, fine, looked, key: `${of} ${fine}`, shapes }, ...kept.filter((sheet) => !isOf(sheet, place, floor))];
  if (fine === Floor.Drawn) floorTaken(of);
  PLACE_SHEET_WORK.painted++;
  PLACE_SHEET_WORK.took = perfClock.now() - from;
  under = null;
}
