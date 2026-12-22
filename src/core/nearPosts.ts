// What stands free that the close views' near plane keeps off, as it keeps off the arena's wall (`nearClear` in
// core/renderer.ts): a place's columns, each a box round it. The camera over the shoulder may stand a hand from a
// column, which the wall's casts never meet, and the near plane at 0.5 m cut away all of it facing the camera but its
// two edges: in the hall of heroes a column between the camera and him was a thin pale sliver from top to bottom of the
// screen, its ghost cut away with it (#948, `lab village --only columnsNotCut`).
import { Box3, Ray, Vec3 } from '../engine/api/index.ts';

/** each place's posts, by its name (`G.arena.place`) */
const posts = new Map<string, readonly Box3[]>();

/** `place`'s posts the near plane keeps off: each a box round all of one, its foot to its top. */
export function keepNearOff(place: string, boxes: readonly Box3[]): void {
  posts.set(place, boxes);
}

/**
 * `camera` moved out level from each of `place`'s posts it stands within `room` m of, taken as the round post its box
 * is drawn round (its half width): the near plane comes no nearer than a hand (`BOOM_NEAR` in core/renderer.ts), and
 * a camera a few centimetres off a column still cut it. Over its top and under its foot the push eases off over
 * `room` (`heldAt`): it stopped at the top at once, and in the hall's doorway, the boom easing out lifting the camera
 * past a column's top, it jumped 5 cm back in a frame (`lab village --only cameraBeforeWalls`, "never settling").
 */
export function keepOffPosts(place: string | undefined, camera: Vec3, room: number): void {
  const boxes = place === undefined ? undefined : posts.get(place);
  for (const box of boxes ?? []) {
    const held = heldAt(camera.y, box, room);
    if (held <= 0) continue;
    const x = (box.min.x + box.max.x) / 2;
    const z = (box.min.z + box.max.z) / 2;
    const least = (box.max.x - box.min.x) / 2 + room;
    const off = Math.hypot(camera.x - x, camera.z - z);
    if (off >= least) continue;
    // (straight out from its middle; from the middle itself, any way out)
    const toX = off > 1e-4 ? (camera.x - x) / off : 1;
    const toZ = off > 1e-4 ? (camera.z - z) / off : 0;
    camera.x += (x + toX * least - camera.x) * held;
    camera.z += (z + toZ * least - camera.z) * held;
  }
}

/** How wholly a camera `y` high is kept off `box`: wholly beside it, none `room` past its top or foot. */
function heldAt(y: number, box: Box3, room: number): number {
  const past = Math.max(box.min.y - y, y - box.max.y, 0);
  return Math.max(0, 1 - past / room);
}

const _way = new Vec3();
const _hit = new Vec3();
const _ray = new Ray();

/**
 * The share of the way from `from` to `to` before it enters one of `place`'s posts, 1 where it enters none: 0 from
 * inside one.
 */
export function postsReach(place: string | undefined, from: Vec3, to: Vec3): number {
  const boxes = place === undefined ? undefined : posts.get(place);
  if (!boxes?.length) return 1;
  const length = _way.subVectors(to, from).length();
  if (length < 1e-6) return 1;
  _ray.set(from, _way.divideScalar(length));
  let reach = 1;
  for (const box of boxes) {
    if (box.containsPoint(from)) return 0;
    if (!_ray.intersectBox(box, _hit)) continue;
    reach = Math.min(reach, _hit.distanceTo(from) / length);
  }
  return reach;
}
