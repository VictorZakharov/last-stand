// tools/lab ui `castleMap` and `castleMapTouch`: Highwarden's large map (from the owner: "lets add tab map for outside,
// inside it should display outside too"). At each stand of the castle the map is asked for as a player asks for it (M,
// or a finger on the touch Map button; Tab once, playing alone) and read off the frame once it lies flat:
// - it comes, and how long that took from the press, painted ahead or not;
// - its names lie over no other and within the sheet, a screen with no room for all of them keeping the room he's in;
// - his mark stands where he does, over no name, and the room he's in is named; a room's name keeps in its room, or
//   runs over the keep's outer wall alone, and a large sheet leaves none out;
// - indoors, and up on the roof, the map says which floor it shows;
// - indoors the castle round the keep is the ward's map to the pixel, and the keep is opened: another picture there;
// - and none of its folk is in the picture of his floor.
// Then a room's name clicked walks him to it, and the stable's, clicked in the hall, takes him out to the ward.
// The canaries: the map held from being painted, the keep left shut, one name laid on another, one on his mark, one
// wider than its room, a room past the walls.
import { G } from '../../../src/state';
import { KEEP } from '../../../src/data/castlePlan';
import { overChanged } from '../../../src/engine/frameChanged';
import { perfClock } from '../../../src/core/perfClock';
import { render } from '../../../src/core/renderer';
import { onSheet } from '../../../src/ui/mapSheetArt';
import {
  floorHere, forgetPlaceSheet, isBare, PLACE_SHEET, PLACE_SHEET_WORK, placeSheetHere,
} from '../../../src/ui/placeSheets';
import { forgetPlaceMaps, placeMapHere } from '../../../src/ui/placeMinimap';
import { setVillageMap, villageMapOpen } from '../../../src/ui/villageMap';
import { FOLDS } from '../../../src/ui/villageMapFold';
import { aloftAt } from '../../../src/world/ground';
import type { MapSpot, SheetName } from '../../../src/world/placeMap';
import { standBy, stands, walkPath } from '../../../src/world/walkPath';
import { dropShapes, putShapes, SHAPES, shapesOf } from '../../../src/engine/shapePictures';
import { boxOf, middleOf, type Lab, type Pictured } from './lab';
import { readFolk } from './mapNobody';
import { castleStands, goToCastleStand, leaveCastle, type CastleStand } from './minimapCastleStands';
import { readOpaque } from './pixels';
import type { Found } from './uiKit';
import { touchMode } from './uiTouch';

/** the canaries' problems, and what each plants */
export const CASTLE_MAP_CANARIES = [
  { name: 'nothing painted on it', what: 'the map held from being painted' },
  { name: 'the keep is shut', what: 'the keep left with its roof on' },
  { name: 'lies over', what: 'one name laid on another' },
  { name: 'under his mark', what: 'a name laid where he stands' },
  { name: 'over its walls', what: 'a room\'s name on one line, spread' },
  { name: 'no way into', what: 'a room past the walls' },
  { name: 'lies over the keep', what: 'the orchard\'s name pushed over the keep' },
  { name: 'stands elsewhere than in the ward', what: 'and so not where the ward\'s map has it' },
  { name: 'is number', what: 'a room given a number the key hasn\'t' },
] as const;
/** a number no key has */
const UNKEYED = '99';
/** the floors' canaries */
export const CASTLE_FLOORS_CANARIES = [
  { name: 'gone for a frame', what: 'the sheet let go before the next is drawn' },
  { name: 'never laid again', what: 'a floor with nothing painted left to the minimap' },
];

/** the stands the map is opened at, by their names in `castleStands` */
const WARD = 'Highwarden, its ward by the arch';
const HALL = "Highwarden, the keep's hall";
const GALLERIES = "Highwarden, the keep's galleries";
const ROOF = "Highwarden, the keep's roof";
const OTHERS = [
  ROOF,
  GALLERIES,
  'Highwarden, the upper rooms',
  'Highwarden, the cellars',
];
/** frames for the map to unfold or fold away, and for the kit to lay out what changed */
const FOLD_FRAMES = 60;
const SETTLE = 4;
/** the longest the page may be kept at a time by what's drawn on the map (ms): a worker's words handed on, or a step */
const KEPT_MOST = 40;
/** frames read as a map that's open is drawn again */
const LAID_FRAMES = 14;
/** the one of them the canary takes the sheet away for */
const GONE_AT = 6;
/** the longest a pick may take to find where to send him (ms, the browser's) */
const LOOK_MOST = 100;
/** the longest the map may take to come once it's asked for with none painted (ms, the browser's), and with it held for
 *  the canary. Painting it is half a second (`npm run castle -- maps sheets`): the rest is the dev server handing the
 *  worker its modules one by one, past the 6 s it's given on a loaded PC, and then the page paints it */
const COMES_MOST = 20_000;
const HELD_FOR = 1500;
/** the longest till it's as it will stay (ms: a worker reads the floor's picture back, in the browser's own time) */
const SETTLES_MOST = 40_000;
/** how long the canary leaves a floor unpainted (ms) */
const LEFT_FOR = 5_000;
/** the longest he may take to walk where he was sent (frames: by the browser's time a loaded PC's few fell short) */
const WALK_MOST = 60 * 45;
/** how near a walk must end to where the name sends him (m) */
const THERE = 0.4;
/** how far two pixels' channels may differ and be the same (the picture is resampled), the share of the castle outside
 *  the keep that may differ from the ward's map, and the least of the keep that must */
const SAME = 24;
const OUTSIDE_MOST = 0.01;
/** the paper's torn edge, past which the world shows (a share of the sheet) */
const TORN = 0.04;
const KEEP_LEAST = 0.4;
/** how far round the keep's own walls is neither (m: its shadow) */
const KEEP_EDGE = 3;
/** how much wider and deeper than its room a name may be (a share: onto the walls, but not into the next room) */
const WIDER_MOST = 1.12;
/** the narrowest sheet that names every room (css px) */
const WIDE_SHEET = 1000;
/** how much two names may lie over one another (css px: the kit rounds each box to whole ones) */
const SLACK = 1;
/** a spot of the keep's place nobody can stand on, for the canary */
const PAST_WALLS: MapSpot = [60, 60];
/** how far a name of the castle outside may stand from where the ward's map has it (css px) */
const STOOD = 1.5;
/** how near his mark a place's name may give way to it (css px) */
const AT_HIM = 60;
/** the tallest window taken for a phone's, played by touch (css px) */
const PHONE_TALL = 520;
/** how far a name keeps from the middle of his mark (css px) */
const MARK_CLEAR = 6;

/** A flat map as read: its pixels and what covers them (its names and his mark), as shares of the sheet. */
interface SheetRead { image: ImageData; covered: Box[] }
interface Box { left: number; top: number; right: number; bottom: number }

let found: Found = { lines: [], problems: [] };
/** the longest a room's spot took to find (ms) */
let longestLook = 0;
/** which room's that was, and what the walk there takes to plan by itself */
let slowest = '';
let pictures: Pictured[] = [];
/** the ward's map, which every other's outside is held to, and where its names stand */
let wardRead: SheetRead | null = null;
let wardNames = new Map<string, { x: number; y: number }>();

const say = (problem: string): number => found.problems.push(`castleMap: ${problem}`);
const { realNow, realFrame } = window.__labClock;
/** the clock the game times its work by, put back as a state closes */
let clockBefore = perfClock.now;
const sheetElement = (): Element => document.querySelector('#vmap .vm-sheet')!;
const namesShown = (): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('#vmap .vm-name')].filter((name) => !name.hidden);
const textOf = (name: Element): string =>
  name.getAttribute('aria-label') ?? (name.querySelector('span') ?? name).textContent ?? '';

/** Stepped, the browser let go each frame, till `done` or `most` ms of its time are over: whether it was, and when. */
async function steppedTill(lab: Lab, most: number, done: () => boolean): Promise<{ done: boolean; ms: number }> {
  const from = realNow();
  while (!done() && realNow() - from < most) {
    await lab.step(1);
    await realFrame();
  }
  return { done: done(), ms: realNow() - from };
}

/** He stands at `stand`, the page in touch mode if `touch`: the way there is the lab's own, whose mouse leaves it. */
async function goTo(lab: Lab, stand: CastleStand, touch: boolean): Promise<void> {
  await goToCastleStand(lab, stand);
  if (!touch || document.body.classList.contains('touch')) return;
  await touchMode(lab);
  // (the tap on the world may have sent him walking)
  lab.player.walkTo = null;
  await goToCastleStand(lab, stand);
}

/** The map asked for as a player does. */
async function askForMap(lab: Lab, touch: boolean, key = 'KeyM'): Promise<void> {
  if (!touch) {
    await lab.press(key);
    return;
  }
  const button = document.querySelector('#touch-village .tv-map')!;
  if (button.checkVisibility()) await lab.tap(middleOf(button));
  else say(`in ${G.arena.room} no Map button shows on touch`);
}

/** whether the sheet is there to be seen, unfolding or flat */
const onScreen = (): boolean => villageMapOpen() && !document.querySelector('#vmap')!.classList.contains('hidden');

/** Stepped, the browser let go each frame, till `done` or he's had `WALK_MOST` frames to walk there: whether it was. */
async function walkedTill(lab: Lab, done: () => boolean): Promise<boolean> {
  for (let frame = 0; frame < WALK_MOST && !done(); frame++) {
    await lab.step(1);
    await realFrame();
  }
  return done();
}

/** The map asked for and flat: how long it took to come (ms), or null where it never did. */
async function opened(lab: Lab, touch: boolean, most = COMES_MOST, key?: string): Promise<number | null> {
  await askForMap(lab, touch, key);
  const came = await steppedTill(lab, most, onScreen);
  if (!came.done) return null;
  await lab.step(FOLD_FRAMES);
  return came.ms;
}

/** The map put away. */
async function closed(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
}

/** `box` (css px) as shares of the sheet. */
function sharesOf(box: DOMRect, sheet: DOMRect): Box {
  return {
    left: (box.left - sheet.left) / sheet.width, right: (box.right - sheet.left) / sheet.width,
    top: (box.top - sheet.top) / sheet.height, bottom: (box.bottom - sheet.top) / sheet.height,
  };
}

/** The flat sheet read off the frame, drawn in this task. */
function readSheet(): SheetRead {
  const sheet = boxOf(sheetElement());
  overChanged('the lab');
  render();
  const covering = [...namesShown(), ...document.querySelectorAll('#vmap .vm-you, #vmap .vm-close')];
  const margin = 0.015;
  const covered = covering.map((element) => {
    const { left, right, top, bottom } = sharesOf(boxOf(element), sheet);
    return { left: left - margin, right: right + margin, top: top - margin, bottom: bottom + 2 * margin };
  });
  return { image: readOpaque(sheet), covered };
}

const within = (box: Box, u: number, v: number): boolean =>
  u > box.left && u < box.right && v > box.top && v < box.bottom;

/** The keep's walls on the sheet, `by` m further out (shares of the sheet). */
function keepBox(by: number): Box {
  const { view } = placeSheetHere()!;
  const across = KEEP.half + KEEP.turret.r + by;
  const deep = KEEP.deep + KEEP.turret.r + by;
  const [left, top] = onSheet(view, KEEP.x - across, KEEP.z - deep);
  const [right, bottom] = onSheet(view, KEEP.x + across, KEEP.z + deep);
  return { left, right, top, bottom };
}

/** What differs from the ward's map: the shares of it round the keep and in it, and of each panel round the keep, with
 *  how much lighter that is than the ward's (of 255). */
interface Apart {
  outside: number;
  keep: number;
  panels: string;
}

/** `read` against the ward's map, inside the paper's torn edge. */
function apartFrom(ward: SheetRead, read: SheetRead): Apart {
  const { width, height, data } = read.image;
  const other = ward.image.data;
  const walls = keepBox(-KEEP_EDGE);
  const clear = keepBox(KEEP_EDGE);
  const covered = [...ward.covered, ...read.covered];
  const counts = { outside: 0, outsideOf: 0, keep: 0, keepOf: 0 };
  const panels = Array.from({ length: FOLDS.across * FOLDS.down }, () => ({ of: 0, differing: 0, lighter: 0 }));
  const paper = { left: TORN, right: 1 - TORN, top: TORN, bottom: 1 - TORN };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width;
      const v = (y + 0.5) / height;
      const inKeep = within(walls, u, v);
      if (!within(paper, u, v) || (!inKeep && within(clear, u, v))) continue;
      if (covered.some((box) => within(box, u, v))) continue;
      const at = (y * width + x) * 4;
      const differs = [0, 1, 2].some((channel) => Math.abs(data[at + channel] - other[at + channel]) > SAME);
      if (inKeep) {
        counts.keepOf++;
        if (differs) counts.keep++;
      } else {
        const panel = panels[Math.floor(v * FOLDS.down) * FOLDS.across + Math.floor(u * FOLDS.across)];
        panel.of++;
        panel.lighter += data[at] - other[at];
        counts.outsideOf++;
        if (!differs) continue;
        panel.differing++;
        counts.outside++;
      }
    }
  }
  return {
    outside: counts.outside / counts.outsideOf,
    keep: counts.keep / counts.keepOf,
    panels: panels.map(({ of, differing, lighter }) =>
      `${(100 * differing / Math.max(1, of)).toFixed(0)}% ${(lighter / Math.max(1, of)).toFixed(0)}`).join(', '),
  };
}

/** a place's title as the map letters it: with no "The" */
const onMap = (title: string): string => title.replace(/^The /, '');

/** The names against each other and the sheet's edges. */
function namesClear(where: string): void {
  const sheet = boxOf(sheetElement());
  const names = namesShown().map((name) => ({ text: textOf(name), box: boxOf(name) }));
  for (const [nth, { text, box }] of names.entries()) {
    const past = box.left < sheet.left - SLACK || box.right > sheet.right + SLACK
      || box.top < sheet.top - SLACK || box.bottom > sheet.bottom + SLACK;
    if (past) say(`${where}: "${text}" reaches past the sheet`);
    for (const other of names.slice(nth + 1)) {
      const across = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
      const down = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
      if (across > SLACK && down > SLACK) say(`${where}: "${text}" lies over "${other.text}"`);
    }
  }
}

/** The rooms told by a number: each with its line in the key, which stands in the window and over no name. */
function keyKept(where: string): number {
  const key = document.querySelector<HTMLElement>('#vmap .vm-key')!;
  const lines = key.hidden ? [] : [...key.children];
  const numbered = [...document.querySelectorAll<HTMLElement>('#vmap .vm-name.keyed')];
  for (const room of numbered) {
    const line = lines.find((one) => one.querySelector('.vm-key-number')?.textContent === room.dataset.key);
    const said = line?.querySelector('span')?.textContent;
    if (said !== textOf(room)) say(`${where}: "${textOf(room)}" is number ${room.dataset.key}, "${said}" in the key`);
  }
  if (lines.length !== numbered.length) say(`${where}: ${lines.length} lines in the key for ${numbered.length} rooms`);
  if (!lines.length) return 0;
  const box = boxOf(key);
  if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
    say(`${where}: the rooms' key reaches past the window`);
  }
  for (const line of lines) {
    const own = boxOf(line);
    const inside = own.left > box.left - SLACK && own.right < box.right + SLACK
      && own.top > box.top - SLACK && own.bottom < box.bottom + SLACK;
    if (!inside) say(`${where}: "${line.querySelector('span')?.textContent}" lies out of the rooms' key`);
  }
  for (const name of namesShown()) {
    const other = boxOf(name);
    const across = Math.min(box.right, other.right) - Math.max(box.left, other.left);
    const down = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
    if (across > SLACK && down > SLACK) say(`${where}: the rooms' key lies over "${textOf(name)}"`);
  }
  return numbered.length;
}

/** The names against his mark, and the rooms' against their walls; none of the rooms left without its name or its
 *  number but the one he stands in, whose number may lie under his mark: it's lit in the key. */
function namesKept(where: string): void {
  const sheet = boxOf(sheetElement());
  const mark = middleOf(document.querySelector('#vmap .vm-you')!);
  for (const name of namesShown()) {
    const box = boxOf(name);
    const off = Math.max(box.left - mark.x, mark.x - box.right, box.top - mark.y, mark.y - box.bottom);
    if (off < MARK_CLEAR) say(`${where}: "${textOf(name)}" lies under his mark`);
    if (name.dataset.wide) roomKept(where, name, sheet);
  }
  const left = [...document.querySelectorAll<HTMLElement>('#vmap .vm-name')].filter((name) => name.hidden);
  for (const name of left) {
    const lit = name.classList.contains('keyed') && textOf(name) === litInKey();
    if ((name.dataset.wide || sheet.width >= WIDE_SHEET) && !lit) say(`${where}: "${textOf(name)}" is left out`);
  }
}

/** The room the key says he's in. */
const litInKey = (): string | null | undefined =>
  document.querySelector('#vmap .vm-key:not([hidden]) .vm-key-room.here span')?.textContent;

/** The keep's walls and each of its turrets on the sheet (shares of it). */
function keepParts(): Box[] {
  const { view } = placeSheetHere()!;
  const { turret } = KEEP;
  const box = (x: number, z: number, across: number, deep: number): Box => {
    const [left, top] = onSheet(view, x - across, z - deep);
    const [right, bottom] = onSheet(view, x + across, z + deep);
    return { left, right, top, bottom };
  };
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  const turrets = corners.map(([east, south]) =>
    box(KEEP.x + east * turret.x, KEEP.z + south * turret.z, turret.r, turret.r));
  return [box(KEEP.x, KEEP.z, KEEP.half, KEEP.deep), ...turrets];
}

/** The names of the castle outside: off the keep, where they're beside it, and on every floor where the ward's map has
 *  them. */
function outsideNamesKept(where: string): void {
  const sheet = boxOf(sheetElement());
  const parts = keepParts();
  const mark = middleOf(document.querySelector('#vmap .vm-you')!);
  const stood = new Map<string, { x: number; y: number }>();
  for (const name of namesShown()) {
    if (name.dataset.wide || name.classList.contains('floor')) continue;
    const text = textOf(name);
    const box = sharesOf(boxOf(name), sheet);
    const place = parseFloat(name.style.left) / 100;
    const down = parseFloat(name.style.top) / 100;
    const slack = SLACK / sheet.width;
    const over = parts.some((part) => (place < part.left || place > part.right)
      && box.left < part.right - slack && box.right > part.left + slack
      && box.top < part.bottom - slack && box.bottom > part.top + slack);
    if (over) say(`${where}: "${text}" lies over the keep`);
    // (one of a place he stands at gives way to his mark, and is back once he's gone)
    const fromHim = Math.hypot(sheet.left + place * sheet.width - mark.x, sheet.top + down * sheet.height - mark.y);
    if (fromHim < AT_HIM || name.dataset.use) continue;
    const at = middleOf(name);
    const before = wardNames.get(text);
    stood.set(text, at);
    if (before && Math.hypot(at.x - before.x, at.y - before.y) > STOOD) {
      say(`${where}: "${text}" stands elsewhere than in the ward`);
    }
  }
  if (!wardNames.size) wardNames = stood;
}

/** A room's name against its room: within it, or over the keep's outer wall. */
function roomKept(where: string, name: HTMLElement, sheet: DOMRect): void {
  const box = boxOf(name);
  const middle = sheet.left + (parseFloat(name.style.left) / 100) * sheet.width;
  const half = (Number(name.dataset.wide) * sheet.width * WIDER_MOST) / 2 + SLACK;
  const rim = Number(name.dataset.rim) * sheet.width;
  if (box.left < middle - half + Math.min(0, rim) || box.right > middle + half + Math.max(0, rim)) {
    say(`${where}: "${textOf(name)}" reaches over its walls`);
  }
  if (box.bottom - box.top > Number(name.dataset.deep) * sheet.width * WIDER_MOST + SLACK) {
    say(`${where}: "${textOf(name)}" is taller than its room`);
  }
}

/** His mark against where he stands, and the room he's in against the names. */
function markFound(stand: CastleStand): string {
  const sheet = boxOf(sheetElement());
  const mark = middleOf(document.querySelector('#vmap .vm-you')!);
  const place = placeSheetHere()!;
  const [u, v] = onSheet(place.view, ...place.at(G.player.pos.x, G.player.pos.z));
  const off = Math.hypot(mark.x - sheet.left - u * sheet.width, mark.y - sheet.top - v * sheet.height);
  if (off > 0.01 * sheet.width) say(`${stand.name}: his mark is ${off.toFixed(0)} px from where he stands`);
  const named = [...namesShown().filter((name) => !name.classList.contains('keyed')).map(textOf), litInKey()];
  if (place.indoors && !named.includes(onMap(stand.title))) {
    say(`${stand.name}: the room he's in, "${stand.title}", isn't named`);
  }
  if ((place.indoors || stand.name === ROOF) && !namesShown().some((name) => name.classList.contains('floor'))) {
    say(`${stand.name}: nothing says which floor is shown`);
  }
  return `his mark ${off.toFixed(1)} px off`;
}

/** The castle round the keep, and the keep, against the ward's map. */
function outsideFound(stand: CastleStand): string {
  const read = readSheet();
  if (!placeSheetHere()!.indoors) {
    wardRead ??= read;
    return 'the castle out of doors';
  }
  if (!wardRead) throw new Error('lab: castleMap: the ward is read first');
  const { outside, keep, panels } = apartFrom(wardRead, read);
  const share = `${(outside * 100).toFixed(1)}%, by panel ${panels}`;
  if (outside > OUTSIDE_MOST) say(`${stand.name}: the castle outside isn't the ward's (${share})`);
  if (keep < KEEP_LEAST) say(`${stand.name}: the keep is shut (${(keep * 100).toFixed(0)}% of it differs)`);
  return `outside ${(outside * 100).toFixed(2)}% from the ward's, the keep ${(keep * 100).toFixed(0)}%`;
}

/** Whether the sheet open now has the place painted on it, said for `where`: it opens on bare parchment till it has. */
function paintedFound(where: string): void {
  const { sheet } = document.querySelector<HTMLElement>('#vmap .vm-paper')!.dataset;
  if (isBare(sheet)) say(`${where}: a bare parchment, nothing painted on it`);
}

/** The map opened at `stand`, read and pictured. */
async function standFound(lab: Lab, stand: CastleStand, touch: boolean, key?: string): Promise<void> {
  await goTo(lab, stand, touch);
  // (asked for before any of it is painted: the longest he waits)
  forgetPlaceSheet();
  const cold = await opened(lab, touch, COMES_MOST, key);
  if (cold === null) {
    say(`${stand.name}: never unfolded in ${COMES_MOST / 1000} s`);
    return;
  }
  // (indoors it may come with the plan of his floor, and is painted again with the engine's own picture of it)
  const settled = await steppedTill(lab, SETTLES_MOST, () => PLACE_SHEET_WORK.idle);
  if (!settled.done) say(`${stand.name}: still being painted ${SETTLES_MOST / 1000} s after it came`);
  await lab.madeWhole();
  paintedFound(stand.name);
  if (floorHere(placeMapHere()!) !== stand.nth) say(`${stand.name}: he isn't on floor ${stand.nth + 1}`);
  roomsReached(stand);
  await lab.step(SETTLE);
  const total = document.querySelectorAll('#vmap .vm-name').length;
  const names = namesShown().length;
  namesClear(stand.name);
  const numbered = keyKept(stand.name);
  namesKept(stand.name);
  outsideNamesKept(stand.name);
  const parts = [markFound(stand), outsideFound(stand)];
  if (placeSheetHere()!.indoors) {
    const { line, problem } = readFolk(stand.name);
    found.lines.push(line);
    if (problem) say(problem);
  }
  pictures.push(await lab.screen(`${stand.name}, the map`));
  await closed(lab);
  const again = await opened(lab, touch);
  await closed(lab);
  found.lines.push(`  ${stand.name}: came ${cold.toFixed(0)} ms after the press with none painted, `
    + `${again?.toFixed(0) ?? 'never'} after; ${names} of ${total} names, ${numbered} by number; ${parts.join('; ')}`);
}

/** The name `text` clicked on the open map. */
async function pickName(lab: Lab, text: string, touch: boolean): Promise<void> {
  // (a room told by its number is picked in the key)
  const name = [...document.querySelectorAll<HTMLElement>('#vmap .vm-key:not([hidden]) .vm-key-room')]
    .find((line) => line.querySelector('span')?.textContent === text)
    ?? namesShown().find((one) => textOf(one) === text);
  if (!name) throw new Error(`lab: castleMap: no "${text}" on the map to pick`);
  if (touch) await lab.tap(middleOf(name));
  else await lab.clickOn(name);
}

/** From the hall, the map open: another room picked and walked to, by the key where any is told by its number. */
async function roomPicked(lab: Lab, hall: CastleStand, touch: boolean): Promise<void> {
  const place = placeSheetHere()!;
  const rooms = place.names(0).filter(({ room: isRoom, text }) => isRoom && text !== onMap(hall.title)
    && namesShown().some((name) => textOf(name) === text));
  // (the council's, if it's named: a table stands in the middle of it)
  const keyed = new Set([...document.querySelectorAll('#vmap .vm-name.keyed')].map(textOf));
  const room = rooms.find(({ text }) => keyed.has(text))
    ?? rooms.find(({ text }) => text === 'Council Room') ?? rooms[0];
  if (!room) {
    found.lines.push('  no room but his own is named in the hall on this screen');
    await closed(lab);
    return;
  }
  await pickName(lab, room.text, touch);
  await lab.step(SETTLE);
  if (villageMapOpen()) say(`the map stayed open with "${room.text}" picked`);
  // (he keeps the spot he was sent to once he stands on it: he's there by where he is)
  const sent = G.player.walkTo?.clone();
  const offSpot = (): number => (sent ? Math.hypot(G.player.pos.x - sent.x, G.player.pos.z - sent.z) : Infinity);
  const arrived = await walkedTill(lab, () => offSpot() < THERE);
  const within = inRoom(room, place.at(G.player.pos.x, G.player.pos.z));
  found.lines.push(`  "${room.text}" picked in the hall: ${within ? 'in it' : 'not in it'} when he stood`);
  if (!arrived || !within) say(`"${room.text}" picked, he ended ${offSpot().toFixed(1)} m from where he was sent`);
}

/** Whether a spot of the sheet lies in the room `name` is for. */
function inRoom({ at, room }: SheetName, [x, z]: MapSpot): boolean {
  return !!room && Math.abs(x - at[0]) <= room.wide / 2 && Math.abs(z - at[1]) <= room.deep / 2;
}

/** Every room named on his floor has a spot in it that he can stand on, and is sent to. */
function roomsReached({ name, nth }: CastleStand): void {
  const rooms = placeSheetHere()!.names(nth).filter(({ room }) => room);
  // (the first asked makes the floor's grid, which any walk of his does)
  const [first] = rooms;
  const longest = longestLook;
  if (first) roomReached(name, first);
  longestLook = longest;
  for (const one of rooms.slice(1)) roomReached(name, one);
}

/** The spot a pick of the room `one` sends him to: in that room, and one he can stand on. */
function roomReached(where: string, one: SheetName): void {
  if (!('walk' in one.goes)) return;
  const { pos, radius } = G.player;
  const { walk } = one.goes, up = walk.floor;
  const from = realNow();
  const [x, z] = standBy(pos.x, pos.z, walk.x, walk.z, radius, up);
  const took = realNow() - from;
  if (took > longestLook) {
    longestLook = took;
    const again = realNow();
    walkPath(pos.x, pos.z, x, z, radius, up);
    const alone = realNow() - again, off = Math.hypot(x - walk.x, z - walk.z);
    slowest = `"${one.text}", ${off.toFixed(1)} m off its middle; the walk there alone ${alone.toFixed(1)} ms`;
  }
  const standing = stands(x, z, radius, aloftAt(up));
  if (!standing || !inRoom(one, placeSheetHere()!.at(x, z))) say(`${where}: no way into "${one.text}"`);
}

/** From the hall: a room picked, then the stable, which leads out to the ward. */
async function picksFound(lab: Lab, touch: boolean): Promise<void> {
  const hall = castleStands().find(({ name }) => name === HALL)!;
  await goTo(lab, hall, touch);
  await opened(lab, touch);
  await roomPicked(lab, hall, touch);
  await opened(lab, touch);
  await pickName(lab, 'Stable', touch);
  const out = await walkedTill(lab, () => G.arena.room === 'castle');
  const { pos, walkTo } = G.player;
  const still = `still in ${G.arena.room} at ${pos.x.toFixed(1)}, ${pos.z.toFixed(1)}, `
    + `${walkTo ? `on his way to ${walkTo.x.toFixed(1)}, ${walkTo.z.toFixed(1)}` : 'going nowhere'}`;
  found.lines.push(`  "Stable" picked in the keep: ${out ? 'out in the ward' : still}`);
  if (!out) say('"Stable" picked in the keep never took him out to the ward');
}

/** The maps of the ward, first as every other is held to it, and of `names`. */
async function standsFound(lab: Lab, names: readonly string[], touch: boolean): Promise<void> {
  found = { lines: [], problems: [] };
  longestLook = 0;
  pictures = [];
  wardRead = null;
  wardNames = new Map();
  lab.player.walkTo = null;
  PLACE_SHEET_WORK.painted = PLACE_SHEET_WORK.aside = PLACE_SHEET_WORK.longest = 0;
  const stands = castleStands();
  for (const [nth, name] of [WARD, ...names].entries()) {
    // (Tab asks for it too, playing alone)
    await standFound(lab, stands.find((stand) => stand.name === name)!, touch, nth === 1 ? 'Tab' : undefined);
  }
}

/** What painting them took of the page. */
function workSaid(): void {
  const { painted, aside, longest } = PLACE_SHEET_WORK;
  found.lines.push(`  ${painted} painted, ${aside} by a worker; the page kept ${longest.toFixed(1)} ms at the longest`);
  // (none kept: a worker drew them all, and the page had traced the land's letters for a state before)
  if (!longest && aside < painted) say('the page kept: nothing timed');
  found.lines.push(`  a room's spot found in ${longestLook.toFixed(1)} ms at the longest (${slowest})`);
  if (longestLook > LOOK_MOST) say(`a room's spot took ${longestLook.toFixed(1)} ms to find (${slowest})`);
  if (aside === painted && longest > KEPT_MOST) say(`the page kept ${longest.toFixed(1)} ms in one go`);
}

/** The painting timed by the browser's clock while a state is open: the page's own stands still within a frame. */
function onBrowsersClock(): void {
  if (perfClock.now !== realNow) clockBefore = perfClock.now;
  perfClock.now = realNow;
  PLACE_SHEET_WORK.longest = 0;
}

/** The ward's map and the hall's, and what picking a name does. */
export async function openCastleMap(lab: Lab, touch: boolean): Promise<void> {
  onBrowsersClock();
  await standsFound(lab, [HALL], touch);
  await picksFound(lab, touch);
  workSaid();
  // (left open where it says the most, for the state's own picture)
  await goTo(lab, castleStands().find(({ name }) => name === HALL)!, touch);
  if (await opened(lab, touch) === null) say('the hall again: never unfolded');
  // (and as it will stay: laid again with the engine's picture of his floor, it isn't standing still)
  await steppedTill(lab, SETTLES_MOST, () => PLACE_SHEET_WORK.idle);
  await lab.step(LAID_FRAMES);
}

/** The maps of the castle's other floors, his the last of them. */
export async function openCastleFloors(lab: Lab): Promise<void> {
  const touch = innerHeight <= PHONE_TALL;
  onBrowsersClock();
  await standsFound(lab, OTHERS, touch);
  // (it leaves the map open)
  await laidAgain(lab);
  workSaid();
  if (!villageMapOpen()) await opened(lab, touch);
  await steppedTill(lab, SETTLES_MOST, () => PLACE_SHEET_WORK.idle);
  await lab.step(LAID_FRAMES);
}

/** With the hall's map open he's stood up in the galleries, another floor of it, which his minimap hasn't painted yet:
 *  drawn again, every frame of it read. `plant`, the canaries': the sheet let go for one of them, or the floor left
 *  to his minimap, which the open map has put away. */
async function laidAgain(lab: Lab, plant: 'gone' | 'left' | null = null): Promise<void> {
  const stands = castleStands();
  await goToCastleStand(lab, stands.find(({ name }) => name === HALL)!);
  await opened(lab, false);
  await steppedTill(lab, SETTLES_MOST, () => PLACE_SHEET_WORK.idle);
  await lab.step(FOLD_FRAMES);
  const { painted } = PLACE_SHEET_WORK;
  forgetPlaceMaps();
  PLACE_SHEET.waits = plant === 'left';
  await goToCastleStand(lab, stands.find(({ name }) => name === GALLERIES)!);
  let worst = 0;
  const readOne = (): void => {
    worst = Math.max(worst, apartFrom(wardRead!, readSheet()).outside);
  };
  // (from his coming there on: what stands in till the floor is painted has the castle round it too)
  const again = await steppedTill(lab, plant === 'left' ? LEFT_FOR : SETTLES_MOST, () => {
    readOne();
    return PLACE_SHEET_WORK.painted > painted;
  });
  PLACE_SHEET.waits = false;
  for (let frame = 0; frame < LAID_FRAMES; frame++) {
    readOne();
    // (read with no step between: a step puts the sheet back whenever more of it has come)
    if (plant === 'gone' && frame === GONE_AT) {
      const words = shapesOf(SHAPES.map)!;
      dropShapes(SHAPES.map);
      readOne();
      putShapes(SHAPES.map, words);
    }
    await lab.step(1);
  }
  const share = `${(worst * 100).toFixed(1)}%`;
  found.lines.push(`  up in the galleries with it open: at worst ${share} of the castle outside apart in a frame`);
  if (!again.done) {
    const { painted: now, idle } = PLACE_SHEET_WORK;
    say(`up in the galleries with it open: never laid again (${painted} painted before, ${now} now, `
      + `${idle ? 'none' : 'some'} to come, on floor ${floorHere()})`);
  }
  if (!villageMapOpen()) say('up in the galleries with it open: it was put away');
  if (worst > OUTSIDE_MOST) say(`up in the galleries, the map open: ${share} of the outside gone for a frame`);
}

/** Put away, and out of the castle for the states after. */
export async function closeCastleMap(lab: Lab): Promise<void> {
  await closed(lab);
  perfClock.now = clockBefore;
  leaveCastle();
  await lab.step(SETTLE);
}

/** The canaries planted in the hall, each to be found. */
async function planted(lab: Lab): Promise<void> {
  const where = 'planted';
  await closed(lab);
  forgetPlaceSheet();
  PLACE_SHEET.held = true;
  try {
    await opened(lab, false, HELD_FOR);
    paintedFound(where);
    await closed(lab);
  } finally {
    PLACE_SHEET.held = false;
  }
  forgetPlaceSheet();
  PLACE_SHEET.shut = true;
  try {
    await opened(lab, false);
    await steppedTill(lab, SETTLES_MOST, () => PLACE_SHEET_WORK.idle);
    await lab.madeWhole();
    outsideFound(castleStands().find(({ name }) => name === HALL)!);
  } finally {
    PLACE_SHEET.shut = false;
  }
  const past = placeSheetHere()!.names(0).find(({ room }) => room)!;
  roomReached(where, { ...past, goes: { walk: { room: 'castleKeep', x: PAST_WALLS[0], z: PAST_WALLS[1], floor: 0 } } });
  const rooms = namesShown().filter((name) => name.dataset.wide);
  const [first, second, third, fourth, fifth] = rooms;
  second.style.left = first.style.left;
  second.style.top = first.style.top;
  const mark = middleOf(document.querySelector('#vmap .vm-you')!);
  const sheet = boxOf(sheetElement());
  third.style.left = `${mark.x - sheet.left}px`;
  third.style.top = `${mark.y - sheet.top}px`;
  fourth.style.width = `${2 * Number(fourth.dataset.wide) * sheet.width}px`;
  fifth.classList.add('keyed');
  fifth.dataset.key = UNKEYED;
  const orchard = namesShown().find((name) => textOf(name) === 'Orchard')!;
  orchard.style.setProperty('--aside', `${-boxOf(orchard).width}px`);
  await lab.step(SETTLE);
  namesClear(where);
  namesKept(where);
  keyKept(where);
  outsideNamesKept(where);
}

/** What the floors' stands said; with the canary, its two plants' too. */
export async function castleFloorsFound(canary: boolean, lab: Lab): Promise<Found> {
  if (!canary) return found;
  await closed(lab);
  await laidAgain(lab, 'gone');
  await closed(lab);
  await laidAgain(lab, 'left');
  return found;
}

/** What the stands said; with the canary, its plants' too. */
export async function castleMapFound(canary: boolean, lab: Lab): Promise<Found> {
  if (canary) await planted(lab);
  return found;
}

/** Each stand's picture. */
export const castleMapPictures = (): Pictured[] => pictures;
