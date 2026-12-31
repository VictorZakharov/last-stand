// `lab decor`'s room in the curios menu (src/ui/screens/curios/curiosRoom.ts; from play, Kenneth's round 16: "I would
// make this a more graphical interface"), read on each screen `decorMenuText.ts` visits: every spot has its marker, no
// two markers lie on each other, each stands inside its wall's picture and on the furniture its spot is on (over it
// and resting on one of its spots' heights, read against the walls as the game lays them out), each can be scrolled
// into the room's view, no half of a wall is wider than the room's view (none scrolls sideways), and on touch each
// marker is at least a finger's size. `--canary` lays a marker on its neighbour.
import type { Findings } from './decorStand';
import { boxOf, revealOf, type Lab } from './lab';
import { scrollMore, scrollToTop } from '../../../src/ui/kit/drawn';
import type { SpotId } from '../../../src/data/decor';
import { standingSpots } from './standingSpots';
import { roomWalls, type Wall } from '../../../src/ui/screens/curios/curiosRoom';
import { FINGER_PX } from '../../../src/ui/screens/curios/curios';

/** how far a box may be off (px: its edges' rounding) */
const SLACK = 1;
/** frames the kit takes to lay out what changed (a marker moved, the room scrolled) */
const LAID_OUT = 3;
/** the room's padding inside its box (px of the lobby's scale: `padding: 2px`), as css px at most */
const ROOM_PAD = 2;

const menu = (): HTMLElement => document.getElementById('curios')!;

/** Whether rects `a` and `b` share any area (px). */
const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right - SLACK && b.left < a.right - SLACK && a.top < b.bottom - SLACK && b.top < a.bottom - SLACK;

/** Whether `inner` lies within `outer` (px). */
const within = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - SLACK
  && inner.right <= outer.right + SLACK && inner.top >= outer.top - SLACK && inner.bottom <= outer.bottom + SLACK;

/** Every marker in the room, by its spot. */
function markers(): Map<SpotId, HTMLElement> {
  const all = [...menu().querySelectorAll<HTMLElement>('.cu-room .cu-marker')];
  return new Map(all.map((marker) => [marker.dataset.spot as SpotId, marker]));
}

/** Why marker `marker` of `spot` doesn't stand on its furniture in `wall` as the game lays it out (its wall's box
 *  `box`), or null where it does. */
function offItsFurniture(spot: SpotId, marker: DOMRect, wall: Wall, box: DOMRect): string | null {
  const piece = wall.pieces.find((p) => p.spots.includes(spot));
  if (!piece) return `on no furniture of the ${wall.name.toLowerCase()}`;
  const scale = box.width / wall.width;
  const middle = (marker.left + marker.width / 2 - box.left) / scale;
  const foot = (marker.bottom - box.top) / scale;
  if (middle < piece.left - SLACK || middle > piece.right + SLACK) return `off the ${piece.name.toLowerCase()}'s width`;
  if (foot < piece.top - SLACK || foot > piece.bottom + SLACK) return `off the ${piece.name.toLowerCase()}'s height`;
  return null;
}

/** Each marker scrolled into the room's view in turn: those still outside it. */
async function outOfReach(lab: Lab, shown: Map<SpotId, HTMLElement>): Promise<SpotId[]> {
  const room = menu().querySelector<HTMLElement>('.cu-room')!;
  const lost: SpotId[] = [];
  for (const [spot, marker] of shown) {
    revealOf(marker);
    await lab.step(LAID_OUT);
    if (!within(boxOf(marker), boxOf(room))) lost.push(spot);
  }
  scrollToTop(room);
  await lab.step(LAID_OUT);
  return lost;
}

/** The room read as the menu shows it now (its room's tab shown), `size` naming the screen; `touch`, played by a
 *  finger. `canary` lays the second marker on the first (put back after). */
export async function menuRoomRead(
  lab: Lab,
  f: Findings,
  size: string,
  touch: boolean,
  canary: boolean
): Promise<void> {
  const shown = markers();
  const missing = standingSpots().filter((spot) => !shown.has(spot));
  const list = [...shown];
  const [first, second] = [list[0][1], list[1][1]];
  const put = { left: second.style.left, top: second.style.top };
  if (canary) Object.assign(second.style, { left: first.style.left, top: first.style.top });
  await lab.step(LAID_OUT);
  const room = menu().querySelector<HTMLElement>('.cu-room')!;
  const walls = roomWalls(parseFloat(room.style.getPropertyValue('--m')));
  const boxes = list.map(([spot, marker]) => ({ spot, box: boxOf(marker) }));
  const crowded: string[] = [];
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (overlap(boxes[i].box, boxes[j].box)) crowded.push(`${boxes[i].spot} on ${boxes[j].spot}`);
    }
  }
  const off: string[] = [];
  for (const { spot, box } of boxes) {
    const wallBox = shown.get(spot)!.closest<HTMLElement>('.cu-wall')!;
    const wall = walls.find((w) => w.key === wallBox.dataset.wall)!;
    const why = within(box, boxOf(wallBox)) ? offItsFurniture(spot, box, wall, boxOf(wallBox)) : 'outside its wall';
    if (why) off.push(`${spot} ${why}`);
  }
  if (canary) {
    Object.assign(second.style, put);
    await lab.step(LAID_OUT);
  }
  const least = Math.min(...boxes.map(({ box }) => Math.min(box.width, box.height)));
  const view = boxOf(room).width - ROOM_PAD * 2;
  const wide = [...room.querySelectorAll<HTMLElement>('.cu-wall')]
    .filter((wall) => boxOf(wall).width > view + SLACK).map((wall) => wall.dataset.wall);
  const lost = await outOfReach(lab, shown);
  f.lines.push(`the menu's room at ${size}: ${shown.size} markers of ${Math.round(least)} css px, ${crowded.length} on `
    + `another, ${off.length} off their furniture, ${lost.length} out of reach, `
    + `${scrollMore(room) > SLACK ? 'scrolls down' : 'all in view'}`);
  for (const half of wide) f.problems.push(`the curios menu at ${size}: the room's ${half} is wider than its view`);
  if (missing.length) f.problems.push(`the curios menu at ${size}: no marker for ${missing.join(', ')}`);
  for (const pair of crowded) f.problems.push(`the curios menu at ${size}: markers lie on each other: ${pair}`);
  for (const each of off) f.problems.push(`the curios menu at ${size}: a marker isn't on its furniture: ${each}`);
  for (const spot of lost) f.problems.push(`the curios menu at ${size}: the ${spot} marker can't be scrolled to`);
  if (touch && least < FINGER_PX - SLACK) {
    const said = `markers ${Math.round(least)} css px on touch, under a finger's ${FINGER_PX}`;
    f.problems.push(`the curios menu at ${size}: ${said}`);
  }
}

/** Whether the marker laid on its neighbour was seen. */
export function menuRoomCanaries(f: Findings): Record<string, boolean> {
  return { 'a marker laid on another': f.problems.some((p) => p.includes('markers lie on each other')) };
}
