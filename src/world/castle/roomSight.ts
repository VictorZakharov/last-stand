// What of the keep a frame leaves out: one room is seen from another through the doorways between them alone
// (its floor's plan, data/castlePlans.ts), so a room none of whose pieces stands in the cones from the eye through each of them isn't drawn
// (`addFrameCull`, run on the frame's own camera). Between the floors the galleries hide more: from under them, or over their edge. Held to
// the frame drawn whole by `npm run castle -- --keep culls`.
import { DOORWAY, INSIDE, UPPER } from '../../data/castleKeep';
import type { FloorPlan, PlanDoor } from '../../data/castlePlans';
import { Box3, Frustum, Mat4, Vec3, type Camera, type Node } from '../../engine/api/index.ts';
import { isDrawingStill } from '../culling';
import { registerCull } from '../culls';
import { boxThroughDoor, conesFrom, dropCones } from '../doorCones';
import { addFrameCull } from '../doorways';
import type { Opening } from '../doorwayShape';
import { leftOut } from './leftOut';
import type { Gathered } from './roomed';

/** how near a doorway's wall the eye may be before the whole keep is drawn: in its opening, both sides are seen (m) */
const IN_DOORWAY = 0.12;
/** what a sight line over a gallery's edge is let off (m) */
const SPARE = 0.08;

let off = false;
registerCull("the keep's rooms no doorway shows", (held) => { off = held; });

/** A doorway as it's looked through from `from`, one of its two rooms: `out` into the other. */
function openingOf({ x, z, along, up, rooms }: PlanDoor, from: string): Opening {
  const way = rooms[0] === from ? 1 : -1;
  return {
    sill: new Vec3(x, up ? UPPER.top : 0, z), out: along === 'x' ? new Vec3(0, 0, way) : new Vec3(way, 0, 0),
    half: DOORWAY.half, high: DOORWAY.spring + DOORWAY.half,
  };
}

const ways = new Map<string, Opening[]>();
/** The doorways looked through from one room into another, the nearest first. */
function openingsTo(plan: FloorPlan, from: string, to: string): Opening[] {
  const key = `${plan.name} ${from} ${to}`;
  let found = ways.get(key);
  if (!found) {
    let at = from;
    found = plan.way(from, to)!.map((door) => {
      const opening = openingOf(door, at);
      at = door.rooms[0] === at ? door.rooms[1] : door.rooms[0];
      return opening;
    });
    ways.set(key, found);
  }
  return found;
}

/** The room the eye is in; none in a doorway or a wall, or outside. */
function eyeAt(plan: FloorPlan, { x, y, z }: Vec3): string | null {
  const room = plan.roomAt(x, z, !!plan.through && y > UPPER.top);
  if (!room) return null;
  const { west, east, north, south } = room;
  return Math.min(x - west, east - x, z - north, south - z) < IN_DOORWAY ? null : room.id;
}

/** Whether a gallery's floor hides `box`, in a room `side` of the hall on the other floor, from an `eye` in the hall. */
function behindGallery(box: Box3, side: -1 | 1, eye: Vec3): boolean {
  // (they run from the stair to the bridge, and no further: past either end the sight goes round them)
  if (eye.z < UPPER.north || eye.z > UPPER.bridge[1]) return false;
  const to = UPPER.edge - side * eye.x;
  if (to <= 0) return true;
  // (the line over the edge at the nearest of the box's faces: what's lower than it is hidden from below, what's
  // higher from above)
  const near = (side > 0 ? box.min.x : -box.max.x) - UPPER.edge;
  const height = UPPER.top + ((UPPER.top - eye.y) * near) / to;
  return eye.y < UPPER.top ? box.max.y < height - SPARE : box.min.y > height + SPARE;
}

/** The rooms the camera's frame begins in, over a wall the eye stands close by: its near plane cuts that wall away at the frame's
 *  edge, and what's behind it shows there. */
function pastTheWall(plan: FloorPlan, camera: Camera, at: string): string[] {
  const { elements } = camera.projectionMatrix;
  // (let into the wall's face, it shows what's past the wall: only the faces turned to him are drawn)
  const reach = (camera as { near?: number }).near! * Math.hypot(1, 1 / elements[0], 1 / elements[5]) + INSIDE.thick;
  const up = !!plan.through && _eye.y > UPPER.top;
  return plan.rooms.filter((room) => room.id !== at && (room.up === up || room.id === plan.through) && Math.hypot(
    Math.max(room.west - _eye.x, 0, _eye.x - room.east), Math.max(room.north - _eye.z, 0, _eye.z - room.south),
  ) < reach).map(({ id }) => id);
}

const _eye = new Vec3(), _view = new Mat4(), _frustum = new Frustum(), _opening = new Box3();

/** Whether `camera` has any of `opening` in its view. */
function inView({ sill, out, half, high }: Opening): boolean {
  const [across, deep] = out.x ? [IN_DOORWAY, half] : [half, IN_DOORWAY];
  _opening.min.set(sill.x - across, sill.y, sill.z - deep);
  _opening.max.set(sill.x + across, sill.y + high, sill.z + deep);
  return _frustum.intersectsBox(_opening);
}

/** Whether the frame's eye may see any of what's gathered in another room from room `at`: the one it's in, or one it sees
 *  into where a wall is gone. */
function mayShow(plan: FloorPlan, { place, up, pieces }: Gathered, at: string, within = true): boolean {
  let seen = pieces;
  for (const opening of openingsTo(plan, at, place)) {
    if (!inView(opening)) return false;
    conesFrom(opening, _eye, false);
    seen = seen.filter(boxThroughDoor);
    if (!seen.length) return false;
  }
  if (within && at === plan.through && place !== at && _eye.y > UPPER.top !== up) {
    const side = plan.rooms.find(({ id }) => id === place)!.east < 0 ? -1 : 1;
    seen = seen.filter((box) => !behindGallery(box, side, _eye));
  }
  return seen.length > 0;
}

/** Each of `gathered` left out of the frames that can't see it, while the keep is shown and `closed` round the eye (its
 *  ceilings and walls whole: from above it's a doll's house), but for the wall between it and him, whose rooms are `opened`. */
export function cullRooms(plan: FloorPlan, keep: Node, gathered: readonly Gathered[], closed: () => boolean, opened: () => readonly string[]): void {
  const hidden: Node[] = [];
  const showHidden = (): void => {
    for (const node of hidden) node.visible = true;
    hidden.length = 0;
  };
  addFrameCull((camera: Camera) => {
    if (!keep.visible || !keep.parent) return showHidden;
    leftOut.length = 0;
    if (off || !closed() || isDrawingStill()) return showHidden;
    camera.getWorldPosition(_eye);
    const at = eyeAt(plan, _eye);
    if (!at) return showHidden;
    _frustum.setFromProjectionMatrix(_view.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix));
    const open = [...opened(), ...pastTheWall(plan, camera, at)];
    for (const part of gathered) {
      if (part.place === at || !part.node.visible || open.includes(part.place) || mayShow(plan, part, at)) continue;
      if (open.some((room) => mayShow(plan, part, room, false))) continue;
      part.node.visible = false;
      hidden.push(part.node);
      leftOut.push(part.node.name);
    }
    dropCones();
    return showHidden;
  });
}
