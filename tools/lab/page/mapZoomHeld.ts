// `lab ui`'s `mapZoomHeld` state: the large map brought closer while he holds it, seen through his eyes
// (src/entities/heldMap.ts, heldThumbs.ts). From the owner: "bug, hands sync in 1st person, when zooming": the sheet
// in his hands stayed where it lay whole, his hands with it, and the flat map grew over both, his thumbs sunk in the
// paper.
// And of the hands brought along by a pose for a nearer sheet, solved anew as it came: "hands/arms should not get
// smaller as I zoom in", "forearms cannot bend when I zoom in, they have no joins".
// By the wheel, about the window's middle and towards either side, and back:
// - every frame each hand goes with its own end of the map: its thumb's tip lies as far from its hold there as it did
//   with the map whole, as many times larger as the map is;
// - his hands are as many times larger too, never smaller, and no joint of his arms turns;
// - the sheet he holds lies where the flat one does;
// - every pixel of a thumb is as the frame has it, to its edge, and every pixel round it the flat map's.
// The canary leaves the held sheet where it lay whole, draws the flat one over his thumbs, leans his hands as the map
// comes, and leaves the flat one out where his fingers lie behind the paper.
import { armsCamera } from '../../../src/core/renderer';
import { G } from '../../../src/state';
import { HELD_CLOSER } from '../../../src/entities/heldMap';
import { THUMBS_SHOWN } from '../../../src/entities/heldThumbs';
import type { Digit } from '../../../src/entities/models/hands';
import { TUNE } from '../../../src/engine/globals';
import { Color, Quat, Vec3 } from '../../../src/engine/api/index.ts';
import { tune, tuned } from '../../../src/core/tuning';
import { FLAT_ONE, mapFitsHands, setVillageMap } from '../../../src/ui/villageMap';
import { leavesShown, panelsUnseen, SHEET_LIT } from '../../../src/ui/villageMapLeaves';
import { forgetMapZoom, mapView, MAP_ZOOM } from '../../../src/ui/villageMapGestures';
import { zoomedAbout, type MapView } from '../../../src/ui/villageMapZoom';
import { boxOf, type Lab, type PagePoint, type Pictured } from './lab';
import { keepImage, type Finds } from './mapFinds';
import { part } from './mapPutAway';
import { castleStands, goToCastleStand } from './minimapCastleStands';
import { readOpaque } from './pixels';
import type { Found } from './uiKit';
import { PLAIN_LOOK, shownMeshes } from './uiSkinDark';
import { viewBy } from './villageHallCull';

/** the canary's problems, and what each plants */
export const MAP_ZOOM_HELD_CANARIES = [
  { name: 'out of step with the map', what: 'the sheet in his hands left where it lay whole' },
  { name: 'not where the flat one is', what: 'the sheet in his hands left where it lay whole' },
  { name: 'covered by the map', what: 'the flat map drawn over his thumbs' },
  { name: 'the held sheet shows', what: 'his fingers behind the paper taken for being before it' },
  { name: 'as large as the map has them', what: 'his hands left the size they were' },
  { name: 'arms turn', what: 'his hands leant over as the map comes closer' },
];

/** frames for the map to unfold in his hands, or fold away: his arms' swing for it too */
const OPEN_FRAMES = 110;
/** the wheel's turns in and out (px each), the frames after each and to come to rest */
const TURN = { by: 120, turns: 4, frames: 8, rest: 24 };
/** where the pointer is as it's brought closer (shares of the window), and how it's called */
const ABOUT = [
  { name: 'about the middle', x: 0.5, y: 0.5 },
  { name: 'about its left', x: 0.24, y: 0.45 },
  { name: 'about its right', x: 0.76, y: 0.6 },
];
/** how close it's read for his thumbs' pixels (times), about its left and its right, a hand in view in each */
const CLOSER = [1.05, 1.1, 1.25, 1.6, 3];
const SETTLE_FRAMES = 4;
/** where a hand holds its end of the sheet (shares of it): how far out past the end, and how far down */
const HOLD = { out: 0.01, down: 0.525 };
/** the furthest his hands' size may be from the map's own (a share), and a joint of his arms may turn as it comes more
 *  than it does with the map whole, as he breathes (degrees) */
const SIZE_MOST = 0.03, TURN_MOST = 1;
/** frames his breath is read over with the map whole: as many as the wheel is */
const BREATH_FRAMES = 224;
/** how far his hands lean over in the canary, as many times closer the map is (rad) */
const LEANT = 0.3;
/** the hold's lean, by its tunable */
const LEAN = 'mapHold.lean';
/** the furthest a thumb may be from its place, and an edge of the held sheet from the flat one's (css px) */
const OFF_MOST = 4, SHEETS_MOST = 3;
/** the most of a thumb that may not be as the frame has it, and of the map round it that may not be as the flat one is
 *  (shares of the thumb), read this far in from their edge (the picture's pixels), which is smoothed over two. A soft
 *  rim 2% of him wide passed a looser bar, and was seen ("still some hand related bugs on zoom") */
const COVERED_MOST = 0.005, OPEN_MOST = 0.005, EDGE = 2;
/** how far apart two colours are another thing (of 255), and the fewest of a hand's pixels that say anything */
const ANOTHER = 14, READ_LEAST = 400;
/** how close the map is for the pictures that tell why: both his thumbs in view */
const TOLD_AT = 1.25;
/** what a pixel is: neither, his hand's, or the sheet's he holds */
const PIXEL = { off: 0, hand: 1, sheet: 2 } as const;

/** the light the held sheet is told from his skin by */
const NO_GREEN = new Color(1, 0, 1);

/** where he holds the castle's map (`castleStands`) */
const IN_CASTLE = ['Highwarden, its ward by the arch', "Highwarden, the keep's hall"];

/** what's said where no hand holds it */
const NARROW = '  the sheet too narrow on this screen for his two hands: it opens before his eyes';

/** whether what's read is the game's own, and kept */
let keeping = true;

const lines: string[] = [];
const problems: string[] = [];
const pictures: Pictured[] = [];
const finds: Finds = { lines, problems, pictures };

const SIDES = ['left', 'right'] as const;
type Side = (typeof SIDES)[number];

/** Where a point of the world is seen by the camera that draws his arms (css px). */
function onScreen(at: Vec3): PagePoint {
  const ndc = at.clone().project(armsCamera());
  return { x: ((ndc.x + 1) / 2) * innerWidth, y: ((1 - ndc.y) / 2) * innerHeight };
}

/** A digit's tip in the world. */
function tipOf(digit: Digit): Vec3 {
  const last = digit.j.length - 1;
  return digit.j[last].localToWorld(new Vec3(0, -digit.len[last], 0));
}

/** Where `at` lies on the sheet he holds, which stands square to his eyes: straight behind it on the paper (css px).
 *  Seen by his eyes a thumb, 3 cm before the paper, goes 20 px over it as it's brought nearer, as anything before
 *  anything does. */
function onPaper(at: Vec3): PagePoint {
  const camera = armsCamera();
  const depth = camera.worldToLocal(leavesShown()[0][0].clone()).z;
  const point = camera.worldToLocal(at.clone());
  point.z = depth;
  return onScreen(camera.localToWorld(point));
}

/** Where `side`'s hand holds the flat sheet, and where its thumb's tip lies on it (css px). */
function holdOf(side: Side): { hold: PagePoint; tip: PagePoint } {
  const { left, top, width, height } = boxOf(part('.vm-sheet'));
  const across = side === 'left' ? -HOLD.out : 1 + HOLD.out;
  const hand = side === 'left' ? G.player.model.hands!.L : G.player.model.hands!.R;
  return {
    hold: { x: left + across * width, y: top + HOLD.down * height },
    tip: onPaper(tipOf(hand.thumb)),
  };
}

const within = ({ x, y }: PagePoint): boolean => x > 0 && y > 0 && x < innerWidth && y < innerHeight;

/** How far each side of the held sheet lies from the flat one's (css px), the furthest of them. */
function sheetsApart(): number {
  const { left, top, width, height } = boxOf(part('.vm-sheet'));
  const corners = leavesShown().flat().map(onScreen);
  const xs = corners.map(({ x }) => x), ys = corners.map(({ y }) => y);
  return Math.max(Math.abs(Math.min(...xs) - left), Math.abs(Math.max(...xs) - left - width),
    Math.abs(Math.min(...ys) - top), Math.abs(Math.max(...ys) - top - height));
}

/** How long `side`'s hand is on the screen, its wrist to its first finger's tip (css px). */
function handLong(side: Side): number {
  const { hands, joints } = G.player.model, left = side === 'left';
  const wrist = onScreen((left ? joints!.handL : joints!.handR).getWorldPosition(new Vec3()));
  const tip = onScreen(tipOf((left ? hands!.L : hands!.R).f[0]));
  return Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
}

/** The turns of `side`'s arm at its joints. */
function turnsOf(side: Side): Quat[] {
  const joints = G.player.model.joints!;
  const arm = side === 'left' ? [joints.shoulderL, joints.elbowL, joints.handL]
    : [joints.shoulderR, joints.elbowR, joints.handR];
  return arm.map((joint) => joint.quaternion.clone());
}

/** Each hand with the map whole: its thumb from its hold and its length (css px), and its arm's turns. */
type Whole = Record<Side, PagePoint & { long: number; turns: Quat[] }>;
function wholeNow(): Whole {
  G.player.model.root.updateMatrixWorld(true);
  const from = (side: Side): Whole[Side] => {
    const { hold, tip } = holdOf(side);
    return { x: tip.x - hold.x, y: tip.y - hold.y, long: handLong(side), turns: turnsOf(side) };
  };
  return { left: from('left'), right: from('right') };
}

/** The furthest out of step over some frames: his thumbs and the sheets (css px), his hands' size (a share of what it
 *  should be) and his arms' turns (degrees). */
interface Steps { off: number; zoom: number; sheets: number; size: number; turn: number; read: number }

/** The furthest any joint has turned from `were` (degrees). */
const turnedFrom = (were: Quat[], are: Quat[]): number =>
  Math.max(...were.map((was, at) => (was.angleTo(are[at]) * 180) / Math.PI));

/** The most his arms' joints turn as he breathes, the map whole (degrees). */
async function breathNow(lab: Lab): Promise<number> {
  const whole = wholeNow();
  let turn = 0;
  for (let frame = 0; frame < BREATH_FRAMES; frame++) {
    await lab.step(1);
    for (const side of SIDES) turn = Math.max(turn, turnedFrom(whole[side].turns, turnsOf(side)));
  }
  return turn;
}

/** This frame's hands and sheet against where the map has them, into `steps`. */
function readStep(whole: Whole, steps: Steps): void {
  G.player.model.root.updateMatrixWorld(true);
  const { zoom } = mapView();
  steps.sheets = Math.max(steps.sheets, sheetsApart());
  for (const side of SIDES) {
    const { hold, tip } = holdOf(side), at = whole[side];
    steps.size = Math.max(steps.size, Math.abs(handLong(side) / at.long / zoom - 1));
    steps.turn = Math.max(steps.turn, turnedFrom(at.turns, turnsOf(side)));
    const meant = { x: hold.x + at.x * zoom, y: hold.y + at.y * zoom };
    // (gone out of sight with its end of the map, it's anywhere)
    if (!within(meant) && !within(tip)) continue;
    steps.read++;
    const off = Math.hypot(tip.x - meant.x, tip.y - meant.y);
    if (off > steps.off) Object.assign(steps, { off, zoom });
  }
}

/** The map brought closer by the wheel about `at` and let back, every frame read. */
async function readWheel(lab: Lab, name: string, at: PagePoint, breath: number): Promise<void> {
  const whole = wholeNow(), lean = tuned(LEAN);
  const steps: Steps = { off: 0, zoom: 1, sheets: 0, size: 0, turn: 0, read: 0 };
  let closest = 1;
  for (const way of [-1, 1]) {
    for (let turn = 1; turn <= TURN.turns; turn++) {
      await lab.wheel(at, way * TURN.by * devicePixelRatio);
      for (let frame = 0; frame < TURN.frames + (turn === TURN.turns ? TURN.rest : 0); frame++) {
        if (!HELD_CLOSER.follows) tune(LEAN, [lean[0], lean[1] + LEANT * (mapView().zoom - 1)]);
        await lab.step(1);
        readStep(whole, steps);
      }
      closest = Math.max(closest, mapView().zoom);
    }
  }
  tune(LEAN, lean);
  lines.push(`  ${name}: ${closest.toFixed(2)} times closer and back, his thumbs ${steps.off.toFixed(1)} px off `
    + `their places on the map at the most (${steps.zoom.toFixed(2)} times closer), the sheet he holds `
    + `${steps.sheets.toFixed(1)} px `
    + `from the flat one, his hands ${(steps.size * 100).toFixed(1)}% off the map's own size, his arms' joints turned `
    + `${steps.turn.toFixed(2)} degrees (${breath.toFixed(2)} as he breathes, the map whole); ${steps.read} read`);
  if (steps.off > OFF_MOST) {
    problems.push(`mapZoomHeld: ${name}: a hand out of step with the map, ${steps.off.toFixed(0)} px off its place`);
  }
  if (steps.sheets > SHEETS_MOST) {
    problems.push(`mapZoomHeld: ${name}: the sheet in his hands is ${steps.sheets.toFixed(0)} px `
      + 'not where the flat one is');
  }
  if (steps.size > SIZE_MOST) {
    problems.push(`mapZoomHeld: ${name}: his hands ${(steps.size * 100).toFixed(0)}% off being `
      + 'as large as the map has them');
  }
  if (steps.turn > breath + TURN_MOST) {
    problems.push(`mapZoomHeld: ${name}: his arms turn ${steps.turn.toFixed(1)} degrees as the map comes`);
  }
  if (closest < 1.5 || !steps.read) problems.push(`mapZoomHeld: ${name}: nothing read`);
}

/** The window as drawn now, `without` his hands or the sheet he holds. */
async function windowNow(lab: Lab, without: { hands?: boolean; sheet?: boolean } = {}): Promise<ImageData> {
  const { L, R } = G.player.model.hands!;
  const meshes = without.hands ? [...shownMeshes(L), ...shownMeshes(R)] : [];
  for (const mesh of meshes) mesh.visible = false;
  panelsUnseen(!!without.sheet);
  await lab.step(SETTLE_FRAMES);
  const image = readOpaque({ left: 0, top: 0, width: innerWidth, height: innerHeight });
  for (const mesh of meshes) mesh.visible = true;
  panelsUnseen(false);
  return image;
}

/** Whether pixel `at` of two pictures is another thing in each. */
const another = (one: ImageData, other: ImageData, at: number): boolean =>
  [0, 1, 2].some((channel) => Math.abs(one.data[at + channel] - other.data[at + channel]) > ANOTHER);

/** how a picture has what's covered of his thumbs marked, and what shows of the sheet he holds */
const MARKS = { covered: [255, 0, 0], sheet: [0, 90, 255] } as const;
function mark(image: ImageData, at: number, colour: readonly [number, number, number]): void {
  image.data.set(colour, at);
}

/** Which of the window's pixels are his hands' before the paper he holds, and which that paper's (`PIXEL`). Read in
 *  plain colours with no flat map over them, as a hand's shadow on the paper is no part of it: a hand's before it is
 *  the same with the paper gone, and his fingers seen past its ragged edge are where there's none. The paper is lit
 *  with no green, which every skin has: a thumb as brown as the banks of Highwarden behind it was read as the map. */
async function handsOnPaper(lab: Lab): Promise<Uint8Array> {
  const look = TUNE.debug;
  FLAT_ONE.overHands = false;
  TUNE.debug = PLAIN_LOOK;
  SHEET_LIT.by = NO_GREEN;
  const both = await windowNow(lab), sheet = await windowNow(lab, { hands: true });
  const hands = await windowNow(lab, { sheet: true }), none = await windowNow(lab, { hands: true, sheet: true });
  SHEET_LIT.by = null;
  TUNE.debug = look;
  FLAT_ONE.overHands = true;
  return Uint8Array.from({ length: both.width * both.height }, (_, pixel) => {
    const at = pixel * 4;
    if (!another(sheet, none, at)) return PIXEL.off;
    return another(both, sheet, at) && !another(both, hands, at) ? PIXEL.hand : PIXEL.sheet;
  });
}

/** How many pixels of each kind there are well inside it, and how many of those aren't as they should be. */
interface Read { hand: number; covered: number; map: number; open: number }

/** The window as he sees it, with no flat map, and with the flat map and no hands. */
interface Seen { shown: ImageData; bare: ImageData; flat: ImageData }

/** Each pixel `EDGE` or further inside its kind held to what it must be: his hand as the frame has it with no flat map
 *  over it, and the map as the flat one is with no hand before it. What isn't is marked on `marked`. */
function readPixels(what: Uint8Array, { shown, bare, flat }: Seen, marked: ImageData): Read {
  const { width } = shown;
  const read: Read = { hand: 0, covered: 0, map: 0, open: 0 };
  const around = [-EDGE, 0, EDGE].flatMap((down) => [-EDGE, 0, EDGE].map((over) => down * width + over));
  what.forEach((kind, pixel) => {
    if (kind === PIXEL.off || around.some((aside) => what[pixel + aside] !== kind)) return;
    const at = pixel * 4, hand = kind === PIXEL.hand;
    const wrong = another(shown, hand ? bare : flat, at);
    if (hand) read.hand++;
    else read.map++;
    if (!wrong) return;
    if (hand) read.covered++;
    else read.open++;
    mark(marked, at, hand ? MARKS.covered : MARKS.sheet);
  });
  return read;
}

/** His thumbs with the map held at `view`: how much of them the flat one covers, right to their edges, and how much of
 *  the sheet he holds shows in place of the flat one round them. */
async function readCovered(lab: Lab, name: string, view: MapView): Promise<void> {
  MAP_ZOOM.held = view;
  await lab.step(SETTLE_FRAMES);
  const what = await handsOnPaper(lab);
  const shown = await windowNow(lab);
  FLAT_ONE.overHands = false;
  const bare = await windowNow(lab);
  FLAT_ONE.overHands = true;
  const put = THUMBS_SHOWN.over;
  THUMBS_SHOWN.over = false;
  const flat = await windowNow(lab, { hands: true });
  THUMBS_SHOWN.over = put;
  const marked = new ImageData(new Uint8ClampedArray(shown.data), shown.width, shown.height);
  const { hand, covered, open } = readPixels(what, { shown, bare, flat }, marked);
  const said = `${name}, ${view.zoom} times closer`;
  if (hand < READ_LEAST) {
    lines.push(`  ${said}: no thumb of his on it in sight`);
    return;
  }
  const percent = (count: number): string => `${((count / hand) * 100).toFixed(2)}%`;
  lines.push(`  ${said}: ${hand} pixels of his thumbs on it, ${percent(covered)} not as the frame has them, `
    + `${percent(open)} as many of the held sheet for the map round them`);
  if (covered / hand > COVERED_MOST) {
    problems.push(`mapZoomHeld: ${said}: ${percent(covered)} of his thumbs covered by the map`);
  }
  if (open / hand > OPEN_MOST) {
    problems.push(`mapZoomHeld: ${said}: the held sheet shows round his thumbs, ${percent(open)} as many pixels`);
  }
  // (the canary's are left out: under the same names, they'd be seen for the game's own)
  if (!keeping) return;
  keepImage(finds, `${name}, ${view.zoom} times`, shown);
  // (what it must look like: the paper in his hands, lit as it is)
  if (view.zoom === TOLD_AT) keepImage(finds, `${name}, ${view.zoom} times, with no flat map`, bare);
  if (view.zoom === TOLD_AT || covered / hand > COVERED_MOST || open / hand > OPEN_MOST) {
    keepImage(finds, `${name}, ${view.zoom} times, marked`, marked);
  }
}

/** Opened in his hands, read, and put away; said where it's too narrow for them. */
async function readHeld(lab: Lab, at = ''): Promise<void> {
  forgetMapZoom();
  setVillageMap(true);
  await lab.step(OPEN_FRAMES);
  // (asked of it open: put away it has no size)
  if (mapFitsHands()) await readOpen(lab, at);
  else lines.push(NARROW);
  setVillageMap(false);
  await lab.step(OPEN_FRAMES);
  forgetMapZoom();
}

/** The map open in his hands read, about each place; `at`: where he stands, ahead of each line's name. */
async function readOpen(lab: Lab, at: string): Promise<void> {
  const breath = await breathNow(lab);
  for (const { name, x, y } of ABOUT) {
    await readWheel(lab, at + name, { x: Math.round(innerWidth * x), y: Math.round(innerHeight * y) }, breath);
  }
  const whole = boxOf(part('.vm-frame'));
  for (const { name, x, y } of ABOUT.slice(1)) {
    const on = { x: (x * innerWidth - whole.left) / whole.width, y: (y * innerHeight - whole.top) / whole.height };
    const start = mapView();
    for (const zoom of CLOSER) await readCovered(lab, at + name, zoomedAbout(start, zoom, on));
    MAP_ZOOM.held = start;
    await lab.step(SETTLE_FRAMES);
    MAP_ZOOM.held = null;
  }
}

/** The map brought closer in his hands, seen through his eyes and read. */
export async function openMapZoomHeld(lab: Lab): Promise<void> {
  lines.length = problems.length = pictures.length = 0;
  await lab.reduceMotion(false);
  await viewBy(lab, 'first');
  await readHeld(lab);
}

/** Highwarden's map brought closer in his hands, in its ward and in the keep. */
export async function openMapHeldInCastle(lab: Lab): Promise<void> {
  lines.length = problems.length = pictures.length = 0;
  await lab.reduceMotion(false);
  for (const name of IN_CASTLE) {
    await goToCastleStand(lab, castleStands().find((stand) => stand.name === name)!);
    await viewBy(lab, 'first');
    await readHeld(lab, `${name}, `);
  }
}

/** What was found; with the canary, read again with each of its plants. */
export async function mapZoomHeldFound(canary: boolean, lab: Lab): Promise<Found> {
  if (canary && !lines.includes(NARROW)) {
    keeping = false;
    HELD_CLOSER.follows = THUMBS_SHOWN.over = false;
    await readHeld(lab);
    HELD_CLOSER.follows = THUMBS_SHOWN.over = THUMBS_SHOWN.behindToo = true;
    await readHeld(lab);
    THUMBS_SHOWN.behindToo = false;
    keeping = true;
  }
  return { lines, problems };
}

/** The pictures of his thumbs on it, at every size read. */
export const mapZoomHeldPictures = async (): Promise<Pictured[]> => pictures;

/** The map put away, seen from above again, motion reduced again. */
export async function closeMapZoomHeld(lab: Lab): Promise<void> {
  setVillageMap(false);
  await lab.step(OPEN_FRAMES);
  await viewBy(lab, 'top');
  await lab.reduceMotion(true);
}
