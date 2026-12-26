// What of the keep a frame leaves out: a room is seen from the hall, and the hall from a room, through their doorway
// alone, so a place none of whose pieces stands in the cone from the eye through it isn't drawn (`addFrameCull`, run on
// the frame's own camera). Between the floors the galleries hide more: from under them, or over their edge. Held to
// the frame drawn whole by `npm run castle -- --keep culls`.
import { Box3, Frustum, Mat4, Vec3, type Camera, type Node } from '../../engine/api/index.ts';
import { DOORWAY, HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { registerCull } from '../culls';
import { isDrawingStill } from '../culling';
import { boxThroughDoor, conesFrom, dropCones } from '../doorCones';
import { addFrameCull } from '../doorways';
import type { Opening } from '../doorwayShape';
import type { Gathered, Place } from './roomed';

/** how near a doorway's wall the eye may be before the whole keep is drawn: in its opening, both sides are seen (m) */
const IN_DOORWAY = 0.12;
/** what a sight line over a gallery's edge is let off (m) */
const SPARE = 0.08;

let off = false;
/** what the last frame left out, by name (the studio's `culls`) */
export const leftOut: string[] = [];
registerCull("the keep's rooms no doorway shows", (held) => { off = held; });

/** A room's doorway: `out` of it into the hall. */
function doorwayOf(side: -1 | 1, south: boolean, up: boolean): Opening {
  const z = (up ? DOORWAY.above : DOORWAY.below)[south ? 1 : 0];
  return {
    sill: new Vec3(side * HALL.half, up ? UPPER.top : 0, z), out: new Vec3(-side, 0, 0),
    half: DOORWAY.half, high: DOORWAY.spring + DOORWAY.half,
  };
}

/** The place the eye is in; none in a doorway or a wall, or outside. */
function eyeAt({ x, z }: Vec3): Place | null {
  const far = Math.abs(x);
  if (far < HALL.half - IN_DOORWAY) return { side: 0 };
  if (far < HALL.half + INSIDE.thick + IN_DOORWAY || far > INSIDE.x) return null;
  if (Math.abs(z) < INSIDE.thick / 2 + IN_DOORWAY || Math.abs(z) > INSIDE.z) return null;
  return { side: x < 0 ? -1 : 1, south: z > 0 };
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

const _eye = new Vec3(), _view = new Mat4(), _frustum = new Frustum(), _opening = new Box3();

/** Whether `camera` has any of `opening` in its view. */
function inView({ sill, half, high }: Opening): boolean {
  _opening.min.set(sill.x - INSIDE.thick, sill.y, sill.z - half);
  _opening.max.set(sill.x + INSIDE.thick, sill.y + high, sill.z + half);
  return _frustum.intersectsBox(_opening);
}

/** Whether the frame's eye, at `at`, may see any of what's gathered in another place. */
function mayShow({ place, up, pieces }: Gathered, at: Place): boolean {
  if (at.side && place.side === at.side) return false;
  const above = _eye.y > UPPER.top;
  // (out through the eye's own doorway, in through the other's)
  let seen = pieces;
  if (at.side) {
    const own = doorwayOf(at.side, at.south, above);
    if (!inView(own)) return false;
    conesFrom(own, _eye, false);
    seen = seen.filter(boxThroughDoor);
  }
  if (place.side) {
    const { side } = place;
    const other = doorwayOf(side, place.south, up);
    if (!inView(other)) return false;
    conesFrom(other, _eye, true);
    seen = seen.filter(boxThroughDoor);
    if (!at.side && above !== up) seen = seen.filter((box) => !behindGallery(box, side, _eye));
  }
  return seen.length > 0;
}

/** Each of `gathered` left out of the frames that can't see it, while the keep is shown and `closed` round the eye (its
 *  ceilings and walls whole: from above it's a doll's house). */
export function cullRooms(keep: Node, gathered: readonly Gathered[], closed: () => boolean): void {
  const hidden: Node[] = [];
  const showHidden = (): void => {
    for (const node of hidden) node.visible = true;
    hidden.length = 0;
  };
  addFrameCull((camera: Camera) => {
    leftOut.length = 0;
    if (off || !keep.visible || !keep.parent || !closed() || isDrawingStill()) return showHidden;
    camera.getWorldPosition(_eye);
    const at = eyeAt(_eye);
    if (!at) return showHidden;
    _frustum.setFromProjectionMatrix(_view.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix));
    for (const part of gathered) {
      const here = part.place.side === at.side && (!at.side || part.up === _eye.y > UPPER.top)
        && (!at.side || (part.place as { south: boolean }).south === at.south);
      if (here || !part.node.visible || mayShow(part, at)) continue;
      part.node.visible = false;
      hidden.push(part.node);
      leftOut.push(part.node.name);
    }
    dropCones();
    return showHidden;
  });
}
