// The cones from the eye through a building's openings (its doorway, its windows), which the doorways' cull
// (`doorways.ts`) tests what stands past them by: set for a frame, asked of a sphere or of a box, and let go.
import { Box3, Plane, Sphere, Vec3 } from '../engine/api/index.ts';
import type { Doorway, Opening } from './doorwayShape';

/** how far past the doorway's own edges the cone reaches (m): the camera's matrices stand as the frame's, and a
 *  part's bounds are its box's sphere, so this is only for what moves in it (a dummy struck, the fountain's foam) */
const DOOR_MARGIN = 0.3;
/** how far from the door's face the eye must be for the cone through it to be taken (m): on its face, the cone's
 *  sides are planes through the eye and the doorway's own edges, and say nothing */
export const DOORWAY_SPARE = 0.05;

/** a cone's four sides through an opening's edges, each facing in */
type Cone = Plane[];
/** the cones through each opening this frame is drawn by (the doorway's, and a window's where it has them), as many
 *  set as `conesSet` says */
const cones: Cone[] = [];
let conesSet = 0;
/** whether a harness has every opening show nothing (its canary: all that may be left out is) */
let shut = false;

const _middle = new Vec3(), _across = new Vec3(), _fromSill = new Vec3(), _boxCorner = new Vec3(), _foot = new Vec3();
const fourPoints = (): Vec3[] => Array.from({ length: 4 }, () => new Vec3());
/** an opening's corners in its wall's outer face and its inner one, and the middle of the edge each side goes by */
const _corners = fourPoints(), _inner = fourPoints(), _edges = fourPoints();

/** For a harness (tools/lab): every opening shut (`on`), or as they are. */
export function shutOpenings(on: boolean): void {
  shut = on;
}

/** The frame's cones let go. */
export function dropCones(): void {
  conesSet = 0;
}

/** Where `eye` stands from `door`'s sill: along the wall (its `x`), up (its `y`) and out through the doorway (its
 *  `z`, negative inside). */
export function fromSill(door: Opening, eye: Vec3): Vec3 {
  const offset = _fromSill.copy(eye).sub(door.sill);
  const along = offset.x * -door.out.z + offset.z * door.out.x;
  const out = offset.x * door.out.x + offset.z * door.out.z;
  return offset.set(along, offset.y, out);
}

/** The corners of `door`'s opening `within` metres into its wall from the outer face, into `corners` (round it: bottom
 *  one side, top that side, top the other, bottom the other), its middle into `_middle`. */
function cornersOf(door: Opening, within: number, corners: Vec3[]): void {
  const across = _across.set(-door.out.z, 0, door.out.x).multiplyScalar(door.half + DOOR_MARGIN);
  const low = door.sill.y - DOOR_MARGIN, top = door.sill.y + door.high + DOOR_MARGIN;
  const foot = _foot.copy(door.sill).addScaledVector(door.out, -within);
  corners[0].copy(foot).sub(across).setY(low);
  corners[1].copy(foot).sub(across).setY(top);
  corners[2].copy(foot).add(across).setY(top);
  corners[3].copy(foot).add(across).setY(low);
  // (the opening's own middle: a metre past it, a doorway seen from well aside had that point outside its cone, a side
  // was turned about, and a larder in plain sight through it was left out)
  _middle.copy(foot).setY(door.sill.y + door.high / 2);
}

/** `sides[k]` set from `eye` through the `k`-th edge of `corners`, facing `_middle`, and that edge's middle kept. */
function sideFrom(sides: Cone, k: number, corners: Vec3[], eye: Vec3): void {
  const from = corners[k], to = corners[(k + 1) % 4];
  const side = sides[k].setFromCoplanarPoints(eye, from, to);
  if (side.distanceToPoint(_middle) < 0) side.negate();
  _edges[k].copy(from).add(to).multiplyScalar(0.5);
}

/**
 * The next cone's sides set from `eye` through `door`'s edges, each facing the opening's middle. An opening through a
 * thick wall (`thick`) is seen through both its faces: each side goes by whichever face's edge comes further into the
 * view, and where the two leave nothing between them there's no cone. By the outer face alone the hall's windows, from
 * well along its wall, had the meadow and the cottages past them drawn, 58,000 triangles of a frame, not a pixel of it
 * seen past the wall's own thickness.
 */
function coneFrom(door: Opening, eye: Vec3): void {
  if (conesSet === cones.length) cones.push(Array.from({ length: 4 }, () => new Plane()));
  const sides = cones[conesSet++];
  cornersOf(door, 0, _corners);
  for (let k = 0; k < 4; k++) sideFrom(sides, k, _corners, eye);
  // (an eye in the wall itself, or on its face, is told by the outer face alone)
  if (!door.thick || Math.abs(fromSill(door, eye).z + door.thick / 2) < door.thick / 2 + DOORWAY_SPARE) return;
  cornersOf(door, door.thick, _inner);
  for (let k = 0; k < 4; k++) {
    _boxCorner.copy(_inner[k]).add(_inner[(k + 1) % 4]).multiplyScalar(0.5);
    if (sides[k].distanceToPoint(_boxCorner) > 0) sideFrom(sides, k, _inner, eye);
  }
  if (sides.some((side, k) => side.distanceToPoint(_edges[(k + 2) % 4]) <= 0)) conesSet--;
}

/** The cones set from `eye` through `door`'s doorway and each window it sees out through (inside) or in through
 *  (outside, before it: `inward`, the cones opening into the building). */
export function conesFrom(door: Opening & Pick<Doorway, 'windows'>, eye: Vec3, inward: boolean): void {
  conesSet = 0;
  coneFrom(door, eye);
  for (const window of door.windows ?? []) {
    const out = fromSill(window, eye).z;
    if (inward ? out > DOORWAY_SPARE : out < -DOORWAY_SPARE) coneFrom(window, eye);
  }
}

/** The cones set from `eye` (outside) through every opening of `door`'s building a line past it may leave by: those
 *  facing away from the eye. However it comes in (the doorway, a window, over the walls), a line goes on away from the
 *  eye, and out through an opening on the building's far sides, or over the walls' tops to what's higher
 *  (`behindWalls.ts`). An opening facing the eye is a way in alone: its cone runs on past the wall behind it, and
 *  taken, everything straight behind the hall read as seen through it (its doorway's from the square; its west
 *  windows' from the cottages west of it, where none of the ruins behind it was left out). */
export function conesOut(door: Doorway, eye: Vec3): void {
  conesSet = 0;
  for (const opening of [door, ...(door.windows ?? [])]) {
    if (fromSill(opening, eye).z <= DOORWAY_SPARE) coneFrom(opening, eye);
  }
}

/** Whether `sphere` meets one of the cones through the building's openings. */
export function seenThroughDoor(sphere: Sphere): boolean {
  if (shut) return false;
  for (let k = 0; k < conesSet; k++) {
    if (cones[k].every((side) => side.distanceToPoint(sphere.center) >= -sphere.radius)) return true;
  }
  return false;
}

/** Whether `box` meets one of the cones through the building's openings, each side tested by the box's corner
 *  furthest along it: a flat tile's sphere, some 6 m across, met a window's cone where the tile lay below it. */
export function boxThroughDoor(box: Box3): boolean {
  if (shut) return false;
  for (let k = 0; k < conesSet; k++) {
    const inside = cones[k].every((side) => {
      _boxCorner.set(
        side.normal.x > 0 ? box.max.x : box.min.x,
        side.normal.y > 0 ? box.max.y : box.min.y,
        side.normal.z > 0 ? box.max.z : box.min.z,
      );
      return side.distanceToPoint(_boxCorner) >= 0;
    });
    if (inside) return true;
  }
  return false;
}
