// A right hand clasped in another's, as in a handshake: palm on palm, its fingers slanting down across the other's palm
// and closed round its far edge onto its back, the thumb along the top. One curl for every finger sent straight ahead
// pushed the tips out through the back of the other's hand (from review: "Need to improve the hand shake"). So each
// joint's bend is its own, found by closing two hands of these sizes on each other until they touched, a finger at a time.
import { lerp } from '../../util';
import type { HandJoints } from './hands';

/** each finger's three bends from the index (rad), and the thumb: its root's turn about x, y and z, its two bends */
export interface Clasp { fingers: readonly (readonly [number, number, number])[]; thumb: readonly [number, number, number, number, number] }

/** held out to be taken: near straight, the thumb up off the palm */
const OPEN: Clasp = { fingers: [[-0.1, 0.06, 0.05], [-0.08, 0.07, 0.05], [-0.07, 0.08, 0.06], [-0.05, 0.1, 0.07]], thumb: [0, 0.2, 0.75, 0, 0] };
/** the thumb's turn about its own length (hands.ts `THUMB_ROLL`) */
const ROLL = -1.3;

/** `h` closed by `k` (0 held out, 1 clasped) from `OPEN` to `closed`. */
export function claspHand(h: HandJoints, closed: Clasp, k: number): void {
  h.f.forEach((f, i) => {
    for (let n = 0; n < 3; n++) f.j[n].rotation.set(lerp(OPEN.fingers[i][n], closed.fingers[i][n], k), 0, n ? 0 : h.s * (i - 1.5) * 0.03);
  });
  const [x, y, z, mid, end] = OPEN.thumb.map((from, n) => lerp(from, closed.thumb[n], k)), t = h.thumb.j;
  t[0].rotation.set(x, h.s * y, -h.s * z);
  t[0].rotateY(h.s * ROLL);
  t[1].rotation.set(mid, 0, 0);
  t[2].rotation.set(end, 0, 0);
}
