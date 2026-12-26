// The wheel or a pinch bringing the talk's camera in on whoever is talked to (game/talkCam.ts): the lens narrows on his
// face and turns after it, so he grows where he stands on the screen, moved in from an edge only as far as his hair
// needs, never over the words along the foot nor the questions down the right.
import { Vec3 } from '../engine/api/index.ts';
import type { TalkShot } from '../data/talkShots';
import { clamp, lerp } from '../util';

/** A camera's place, what it looks at and its field of view (degrees). */
export interface Framed { eye: Vec3; at: Vec3; fov: number }

/** how far his beard's end is under his face's middle (m) */
const DOWN = 0.24;
/** how far his head reaches from there up and to a side (m, `TalkShot.reach`) */
type Reach = TalkShot['reach'];
/** the part of the screen his head is kept in once nearer (-1 to 1, up and to the right): wide, and upright */
const ROOM = { top: 0.92, foot: -0.5, left: -0.6, right: 0.42 };
const UPRIGHT_ROOM = { top: 0.86, foot: -0.02, left: -0.9, right: 0.9 };
const roomOn = (aspect: number): typeof ROOM => (aspect < 1 ? UPRIGHT_ROOM : ROOM);

/** how many times nearer he's brought by the time he stands clear of every edge, or the nearest he comes where that's
 *  less: before it, part of the way there */
const CLEAR_BY = 1.5;

const UP = new Vec3(0, 1, 0);
const _right = new Vec3(), _up = new Vec3(), _ahead = new Vec3(), _face = new Vec3();

/** How far he is, `times` nearer of the `most` he comes, from his place in his shot (0) to one clear of every edge (1). */
export const settledIn = (times: number, most: number): number =>
  times <= 1 ? 0 : Math.min(1, (times - 1) / (Math.min(CLEAR_BY, most) - 1));

const halfOf = (fov: number): number => Math.tan((fov * Math.PI) / 360);

/** `face` as `view` sees it: how far to the right, how far up and how far off (m). The camera's own axes are left in
 *  `_right` and `_up`. */
function seen({ eye, at }: Framed, face: Vec3): { x: number; y: number; far: number } {
  _ahead.copy(at).sub(eye).normalize();
  _right.crossVectors(_ahead, UP).normalize();
  _up.crossVectors(_right, _ahead);
  _face.copy(face).sub(eye);
  return { x: _face.dot(_right), y: _face.dot(_up), far: _face.dot(_ahead) };
}

/** How many times nearer `view` may bring him before his head fills its part of the screen (1: no nearer). */
export function nearest(view: Framed, face: Vec3, reach: Reach, aspect: number): number {
  const room = roomOn(aspect), half = halfOf(view.fov) * seen(view, face).far;
  const tall = ((room.top - room.foot) * half) / (reach.up + DOWN);
  const across = ((room.right - room.left) * half * aspect) / (2 * reach.side);
  return Math.max(1, Math.min(tall, across));
}

/** `view` brought `asked` times nearer his `face`, or as near as it may. */
export function broughtNearer(view: Framed, face: Vec3, reach: Reach, asked: number, aspect: number): Framed {
  const most = nearest(view, face, reach, aspect), times = Math.min(asked, most);
  if (times <= 1) return view;
  const { x, y, far } = seen(view, face), room = roomOn(aspect);
  const before = halfOf(view.fov) * far, half = before / times;
  const moved = settledIn(times, most);
  const kept = (place: number, least: number, most: number): number => lerp(place, clamp(place, least, most), moved);
  const wide = half * aspect;
  const up = kept(y / before, room.foot + DOWN / half, room.top - reach.up / half);
  const side = kept(x / (before * aspect), room.left + reach.side / wide, room.right - reach.side / wide);
  const at = face.clone().addScaledVector(_right, -side * wide).addScaledVector(_up, -up * half);
  return { eye: view.eye, at, fov: (Math.atan(half / far) * 360) / Math.PI };
}
