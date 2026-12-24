// What lies under the ground, seen through a hole in it alone. The Trials' sunken stair goes down 3 m through a hole
// behind the hall of heroes, and its lower steps, walls and landing were drawn from all over the village: from the
// square, some 40 m off, a line in over the hole's near edge meets its far wall half a metre down. The stones wholly
// under `STAIR_DEPTHS` are merged apart from those over them (`userData.mergeDeep`, `stillMerge.ts`), and
// `doorways.ts` leaves them out of the frame where no line from the eye reaches them through the hole, or the hole
// itself is out of the view.
//
// They're judged together: a stone left out casts no shadow in that frame, and all that theirs falls on is each other.
import { Box3, boundsOf, Camera, Frustum, Mat4, type Mesh, Vec3 } from '../engine/api/index.ts';

/** a hole cut in the ground (x0, z0, x1, z1: m, the ground at 0) */
export type GroundHole = readonly [number, number, number, number];

/** how far down a stone must lie whole to be one of the depths (m): deeper, and more is drawn unseen from everywhere;
 *  shallower, and they're seen from further off */
export const STAIR_DEPTHS = -0.8;

const _corner = new Vec3();

/** Whether the ground hides `box`, wholly under it, from `eye` over it. A line to a point of it crosses the ground
 *  once; where those to its corners cross holds where all of them do, so it's hidden where that meets no `hole`. */
export function hiddenByGround(eye: Vec3, hole: GroundHole, { min, max }: Box3): boolean {
  if (eye.y <= 0 || max.y >= 0) return false;
  const [x0, z0, x1, z1] = hole;
  let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity;
  for (let k = 0; k < 8; k++) {
    _corner.set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z);
    const down = eye.y / (eye.y - _corner.y);
    const x = eye.x + (_corner.x - eye.x) * down, z = eye.z + (_corner.z - eye.z) * down;
    west = Math.min(west, x);
    east = Math.max(east, x);
    north = Math.min(north, z);
    south = Math.max(south, z);
  }
  return east < x0 || west > x1 || south < z0 || north > z1;
}

/** what lies in the depths under one hole, and the box round it all, read once it's asked for */
interface Depths { hole: GroundHole; box: Box3; stones: Mesh[] }
const depths: Depths[] = [];

/** Told each merge of stones lying wholly under `STAIR_DEPTHS`, below `hole` (`userData.mergeDeep`'s `made`). */
export function lieUnder(hole: GroundHole): (stone: Mesh) => void {
  const under: Depths = { hole, box: new Box3(), stones: [] };
  depths.push(under);
  return (stone) => {
    under.stones.push(stone);
    under.box.union(boundsOf(stone, new Box3(), true));
  };
}

const _view = new Frustum(), _toScreen = new Mat4(), _opening = new Box3();

/** Whether `camera` shows any of `hole`. */
function holeInView(camera: Camera, [x0, z0, x1, z1]: GroundHole): boolean {
  _toScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _view.setFromProjectionMatrix(_toScreen);
  _opening.min.set(x0, 0, z0);
  _opening.max.set(x1, 0, z1);
  return _view.intersectsBox(_opening);
}

/** Every stone of the depths `camera`, its eye at `eye`, shows none of, given to `hide` (`all`: seen or not, the lab's
 *  canary). */
export function hideDepths(camera: Camera, eye: Vec3, hide: (stone: Mesh) => void, all = false): void {
  for (const { hole, box, stones } of depths) {
    if (eye.y <= 0) continue;
    if (!all && !hiddenByGround(eye, hole, box) && holeInView(camera, hole)) continue;
    for (const stone of stones) if (stone.visible) hide(stone);
  }
}
