// `lab chessdemo --chairs`'s clicks: each chess table's chairs as the mouse meets them from above, at all five boards.
// He stands round the table, near and further off, the view turned each way. Wherever a chair is seen (its pixels read
// off the frame, `drawnPixels.ts`, or nothing standing before it) the pointer is put on it and the game asked what a
// click there would use: it must be the board. Where a bookcase hides the chair, the click must stay the bookcase's.
// Then each chair is clicked by the mouse at the point that did worst (or did while the chairs were passed over), and
// its board must open.
// A click met an upright column round the table's middle and never the chairs, which stand out of it: in Odo's shop a
// click on one opened nothing, and in the Homestead it opened the bookcase, whose column takes in the air before it.
// `canary` has the chairs passed over again (`CHAIR_PICKS.off`), which every board must be caught at, and asks each
// hidden point with the chair met through what hides it (`CHAIR_PICKS.through`), caught among the Homestead's shelves.
import { G } from '../../../src/state';
import type { Venue } from '../../../src/chess/villagers';
import type { VillageObject } from '../../../src/data/village';
import * as village from '../../../src/game/village';
import { cylinder, overPanels } from '../../../src/core/input';
import { closeDialogs } from '../../../src/ui/dialogs';
import { chessOpen } from '../../../src/ui/screens/chess/chess';
import { chairsAt, tablesKept } from '../../../src/world/chessTable';
import type { Seat } from '../../../src/world/seats';
import { boardOf, framesUntil, leaveTable, openRound, standLooking } from './chessStands';
import { drawnPixels, type Drawn } from './drawnPixels';
import { elementUnder, turnTopDown, type Lab, type PagePoint, type Pictured } from './lab';
import { MeshBoxes, rayChunks } from './rayChunks';
import { goInto } from './roomsEntered';
import { Box3, boundsOf, Mesh, Raycaster, Vec2, Vec3 } from './sceneApi.ts';

/** how far from the board he's stood (m), and how many stands at each, dealt round it */
const OFFS = [1.5, 2.6];
const STANDS_EACH = 2;
/** the ways the view is turned (rad: a player turns it by a middle drag) */
const TURNS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
/** the frames the room is given at each stand and turn: what's before him thins over some of them */
const THINS = 40;
/** how far apart the points looked at on a chair are (css px), and the fewest it must show for a stand to count */
const EVERY = 4;
const SEEN_LEAST = 12;
/** how near the board's middle, and how low over its floor, what stands before a chair is its table's own (m) */
const TABLE_WITHIN = 1.45;
const TABLE_UNDER = 1.3;
/** how far before a chair's face what stands before it ends (m), and the room his body and bow take round him (m) */
const CLEAR = 0.005;
const HIS_REACH = 0.9;
const HIS_HEIGHT = 2.4;
/** the share of a hidden chair's points whose click its board may take: the furniture is met by round solids inside it,
 *  whose corners a ray may pass (0.3 and 5.6% in the Homestead) */
const TAKEN_MOST = 0.1;
/** the frames he may take to the board */
const COMES_WITHIN = 420;

/** One chair of a table, and what the pointer met on it over every stand. */
interface Chair {
  name: string;
  seat: Seat;
  seen: number;
  boards: number;
  stands: number;
  others: Map<string, number>;
  /** its points behind another thing, and those of them whose click its board took from another object */
  behind: number;
  taken: Map<string, number>;
  worst: { rank: number; at: [number, number]; turn: number; point: PagePoint } | null;
}

/** What a sweep of one stand's view of a chair met: its points, those that weren't the board's, and those that were not
 *  while the chairs were passed over. */
interface Swept { seen: PagePoint[]; missed: PagePoint[]; onceMissed: PagePoint[] }

/** The game's switches of how a chair is met: passed over, or met through what hides it. */
interface Picks { off: boolean; through: boolean }
const PASSED_OVER: Picks = { off: true, through: false };

/** (a commit from before the chairs were met has none: it is the canary) */
const PICKS = (village as { CHAIR_PICKS?: Picks }).CHAIR_PICKS;

const ray = new Raycaster();
const looked = new Vec2();

/** The pointer's ray at `point` set, all the way or `far` along it. */
function aim({ x, y }: PagePoint, far = Infinity): void {
  ray.setFromCamera(looked.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), G.camera);
  ray.far = far;
}

/** How far along the pointer's ray at `point` it first meets `seat`'s chair as it stands, or Infinity. */
function chairAt(seat: Seat, point: PagePoint): number {
  aim(point);
  const met = seat.outline.map(({ root, instance }) => ray.intersectObject(root, true)
    .find((hit) => instance === undefined || hit.instanceId === instance)?.distance ?? Infinity);
  return Math.min(...met);
}

/** The box round `seat`'s chair on the page (css px). */
function boxOnPage(seat: Seat): { left: number; top: number; right: number; bottom: number } {
  const box = new Box3();
  for (const { root } of seat.outline) box.union(boundsOf(root));
  const across: number[] = [];
  const down: number[] = [];
  for (let corner = 0; corner < 8; corner++) {
    const at = new Vec3(
      corner & 1 ? box.max.x : box.min.x,
      corner & 2 ? box.max.y : box.min.y,
      corner & 4 ? box.max.z : box.min.z,
    ).project(G.camera);
    across.push(((at.x + 1) / 2) * innerWidth);
    down.push(((1 - at.y) / 2) * innerHeight);
  }
  return { left: Math.min(...across), top: Math.min(...down), right: Math.max(...across), bottom: Math.max(...down) };
}

/** What a click at `point` would use, as the game has it under the pointer. */
function pointedAt({ x, y }: PagePoint): VillageObject | null {
  G.renderer.domElement.dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y, bubbles: true }));
  return village.objectPointedNow();
}

function tally(counts: Map<string, number>, name: string): void {
  counts.set(name, (counts.get(name) ?? 0) + 1);
}

/** What a click at `point` would use with the chairs met by `picks`. */
function pointedBy(picks: Picks, point: PagePoint): VillageObject | null {
  if (!PICKS) return pointedAt(point);
  const { off, through } = PICKS;
  Object.assign(PICKS, picks);
  const met = pointedAt(point);
  Object.assign(PICKS, { off, through });
  return met;
}

/** a chair or a bench that isn't the board's, among what clicks were taken from */
const ANOTHER_SEAT = 'another seat';

/** Whether a seat that isn't `board`'s is met before `chair` m along the pointer's ray at `point`. */
function seatBefore(board: VillageObject, chair: number, point: PagePoint): boolean {
  const own = chairsAt(board.room);
  return G.arena.seats.some((seat) => !own.includes(seat) && !seat.ground && chairAt(seat, point) < chair);
}

/** What's shown of the place in this view, cut for rays: sent at its meshes whole, merged as wide as the room, the rays
 *  to the points a chair's pixels don't show were over half of a board's time. */
function placeShown(): MeshBoxes {
  const shown: Mesh[] = [];
  G.arena.shownGroup().traverseVisible((node) => {
    if (node instanceof Mesh) shown.push(node);
  });
  return new MeshBoxes(rayChunks(shown));
}

/** What stands before a chair. */
type Before = 'nothing' | 'its own' | 'another';

/** What stands before a chair met `chair` m along the pointer's ray at `point`, by its shapes and not the frame's
 *  pixels: nothing (a dark chair over a dark floor changes no pixel as it's hidden), the hero or the table's own (a
 *  click through either is the board's as well), or another thing. */
function standsBefore(place: MeshBoxes, chair: number, board: VillageObject, point: PagePoint): Before {
  aim(point, chair - CLEAR);
  const { origin, direction } = ray.ray;
  const his = G.player.pos;
  const first = ray.intersectObjects(place.along(origin, direction, ray.far), false)[0];
  const overHim = cylinder(ray.ray, his.x, his.z, HIS_REACH, his.y, his.y + HIS_HEIGHT) < Infinity;
  const him = overHim ? ray.intersectObject(G.player.obj, true)[0] : undefined;
  if (him && him.distance < (first?.distance ?? Infinity)) return 'its own';
  if (!first) return 'nothing';
  // (one drawn up as near as the table's own chairs, the card table's beside it, is no part of it)
  if (seatBefore(board, chair, point)) return 'another';
  const off = Math.hypot(first.point.x - board.at[0], first.point.z - board.at[1]);
  return off < TABLE_WITHIN && first.point.y - (board.floor ?? 0) < TABLE_UNDER ? 'its own' : 'another';
}

/** Every point of `chair` in this view asked of the game, and counted: seen, or behind another thing. */
function sweep(chair: Chair, isDrawn: Drawn, place: MeshBoxes, board: VillageObject, canary: boolean): Swept {
  const { left, top, right, bottom } = boxOnPage(chair.seat);
  const swept: Swept = { seen: [], missed: [], onceMissed: [] };
  // (whole pixels: a mouse's event carries no others, and a chair's edge asked for between two was the floor's)
  for (let y = Math.max(0, Math.ceil(top)); y < Math.min(innerHeight, bottom); y += EVERY) {
    for (let x = Math.max(0, Math.ceil(left)); x < Math.min(innerWidth, right); x += EVERY) {
      const point = { x, y };
      // (the room's canvas there, nothing of the UI over it)
      if (overPanels.at(x, y) || elementUnder(x, y) !== G.renderer.domElement) continue;
      const along = chairAt(chair.seat, point);
      if (along === Infinity) continue;
      const before = isDrawn(x, y) ? 'nothing' : standsBefore(place, along, board, point);
      if (before === 'its own') continue;
      if (before === 'another') {
        chair.behind++;
        const now = pointedBy({ off: false, through: canary }, point);
        const was = pointedBy(PASSED_OVER, point);
        // (what was the floor's there is no other object's click taken, but for a seat's: it's asked for after them)
        const from = was?.name ?? (seatBefore(board, along, point) ? ANOTHER_SEAT : null);
        if (now === board && from && was !== board) tally(chair.taken, from);
        continue;
      }
      swept.seen.push(point);
      if (pointedBy(PASSED_OVER, point) !== board) swept.onceMissed.push(point);
      const met = pointedAt(point);
      if (met === board) continue;
      swept.missed.push(point);
      tally(chair.others, met?.name ?? 'the floor');
    }
  }
  return swept;
}

/** The one of `points` nearest their middle, where a player aims. */
function middleOne(points: readonly PagePoint[]): PagePoint {
  const x = points.reduce((sum, point) => sum + point.x, 0) / points.length;
  const y = points.reduce((sum, point) => sum + point.y, 0) / points.length;
  const off = (point: PagePoint): number => Math.hypot(point.x - x, point.y - y);
  return points.reduce((nearest, point) => (off(point) < off(nearest) ? point : nearest));
}

/** `count` of `spots`, dealt evenly along the list. */
function dealt<Spot>(spots: readonly Spot[], count: number): Spot[] {
  if (spots.length <= count) return [...spots];
  return Array.from({ length: count }, (_, k) => spots[Math.floor((k * spots.length) / count)]);
}

/** The hero stood at `at` looking at `board`, the view turned to `turn` and what it thins thinned. */
async function look(lab: Lab, board: VillageObject, at: [number, number], turn: number): Promise<void> {
  await standLooking(lab, at, board.at);
  turnTopDown(turn, G.player.pos);
  await lab.step(THINS);
}

/** Each chair of `chairs` swept from every stand round `board`, each way the view turns. */
async function sweepRound(
  lab: Lab, board: VillageObject, chairs: Chair[], canary: boolean, missedMost: number,
): Promise<void> {
  const spots = OFFS.flatMap((off) => dealt(openRound(board, board.at, off), STANDS_EACH));
  for (const at of spots) {
    for (const turn of TURNS) {
      await look(lab, board, at, turn);
      const drawn = drawnPixels(lab, chairs.map(({ seat }) => seat.outline.map(({ root }) => root)));
      const place = placeShown();
      chairs.forEach((chair, k) => {
        const { seen, missed, onceMissed } = sweep(chair, drawn[k], place, board, canary);
        if (seen.length < SEEN_LEAST) return;
        chair.seen += seen.length;
        chair.boards += seen.length - missed.length;
        chair.stands++;
        // (any view that misses now before all others, then the one that missed most with the chairs passed over)
        const misses = missed.length > seen.length * missedMost ? missed : [];
        const rank = misses.length ? 1 + misses.length / seen.length : onceMissed.length / seen.length;
        if (chair.worst && rank <= chair.worst.rank) return;
        const clickedAmong = [misses, onceMissed, seen].find(({ length }) => length > 0)!;
        chair.worst = { rank, at, turn, point: middleOne(clickedAmong) };
      });
    }
  }
}

/** `chair` clicked by the mouse at the point that did worst: what opened. */
async function clicked(lab: Lab, board: VillageObject, chair: Chair, moments: Pictured[]): Promise<boolean> {
  const { at, turn, point } = chair.worst!;
  await look(lab, board, at, turn);
  await lab.mouseTo(point);
  moments.push(await lab.screen(`${board.name}: ${chair.name}, about to be clicked`));
  await lab.click(point);
  const opened = await framesUntil(lab, chessOpen, COMES_WITHIN);
  moments.push(await lab.screen(`${board.name}: ${chair.name}, clicked`));
  // (what a click that missed opened in the board's place, the bookcase's curios, stood over the next chair's click)
  if (opened === null) closeDialogs();
  return opened !== null;
}

/** What `met` counted, the most first, each as a share of `all`. */
function shares(met: Map<string, number>, all: number): string {
  return [...met].sort(([, one], [, other]) => other - one)
    .map(([name, count]) => `${name} ${((count / all) * 100).toFixed(1)}%`).join(', ');
}

/** What the clicks at one board gave: `caught`, whether each fault it looks for was seen. */
export interface Clicks { lines: string[]; problems: string[]; caught: { missed: boolean; taken: boolean } }

/** How a room is laid out as its chairs are asked for: its name, and the share of a chair's points in sight (in a view,
 *  and in all) that may be missed. None in a room as it comes. */
export interface LaidOut { where: string; missedMost: number }

/** The chairs of `venue`'s table asked for by the mouse from above; the lines and problems of each. */
export async function chessClicks(
  lab: Lab, venue: Venue, canary: boolean, moments: Pictured[], laid: LaidOut = { where: venue, missedMost: 0 },
): Promise<Clicks> {
  if (PICKS) PICKS.off = canary;
  try {
    return await readClicks(lab, venue, canary, moments, laid);
  } finally {
    if (PICKS) PICKS.off = false;
  }
}

/** The chairs of `venue`'s table, each by its name. */
function chairsOf(venue: Venue): Chair[] {
  const table = tablesKept().find(([id]) => id === venue)?.[1].table;
  if (!table) throw new Error(`lab: chessdemo: no chess table stands in ${venue}`);
  const { seats: { w, b }, wings = [], fourReady } = table;
  const seats: [string, Seat][] = [['white', w], ['black', b]];
  if (fourReady) wings.forEach((seat, k) => seats.push([`wing ${k + 1}`, seat]));
  return seats.map(([name, seat]) =>
    ({ name, seat, seen: 0, boards: 0, stands: 0, others: new Map(), behind: 0, taken: new Map(), worst: null }));
}

async function readClicks(
  lab: Lab, venue: Venue, canary: boolean, moments: Pictured[], { where, missedMost }: LaidOut,
): Promise<Clicks> {
  await goInto(lab, venue);
  await lab.useView('top');
  const chairs = chairsOf(venue);
  const board = boardOf(venue);
  await sweepRound(lab, board, chairs, canary, missedMost);
  const read: Clicks = { lines: [], problems: [], caught: { missed: false, taken: false } };
  for (const chair of chairs) {
    if (!chair.worst) throw new Error(`lab: chessdemo: ${where}'s ${chair.name} chair was seen from nowhere`);
    const share = chair.boards / chair.seen;
    const opened = await clicked(lab, board, chair, moments);
    await leaveTable(lab);
    const met = share < 1 ? ` (else ${shares(chair.others, chair.seen)})` : '';
    const line = `${where}, ${chair.name}: ${chair.seen} points in ${chair.stands} views, the board's `
      + `${(share * 100).toFixed(1)}%${met}; clicked, ${opened ? 'the board opened' : 'no board opened'}`;
    read.lines.push(line);
    if (1 - share > missedMost || !opened) {
      read.caught.missed = true;
      read.problems.push(line);
    }
    if (!chair.behind) continue;
    const taken = [...chair.taken.values()].reduce((sum, count) => sum + count, 0);
    const from = taken ? `: ${shares(chair.taken, chair.behind)}` : '';
    read.lines.push(`  behind another thing at ${chair.behind} more, ${taken} of its clicks taken${from}`);
    // (a seat is met as it's drawn: none of its clicks may go)
    if (taken <= chair.behind * TAKEN_MOST && !chair.taken.has(ANOTHER_SEAT)) continue;
    read.caught.taken = true;
    read.problems.push(`${where}, ${chair.name}: ${taken} clicks of ${chair.behind} taken from what hides it`);
  }
  return read;
}
