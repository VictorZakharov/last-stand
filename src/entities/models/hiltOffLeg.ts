// The hilt of what a hand strikes with stays out of his legs. The solver that keeps a blade off his own body
// (`cleaveSurface.ts`) reads the blade alone: as a cut ended low before his thigh its point was clear and its pommel,
// behind his hand, lay 8 cm in his leg, and a great sword's butt 8.5. Once his legs are solved the hand goes straight
// out from the leg its hilt is in, by what clears it and no more.
import type { Mat4 } from '../../engine/api/index.ts';
import { Vec3 } from '../../engine/api/index.ts';
import type { Link } from './cleaveBody.ts';
import { strapGives } from './shieldStrap.ts';

/** How far up a weapon from his hand its hilt goes (m, its guard in it), and how fine its corners are kept: a slice of
 *  its length (m), and how many ways round. */
const HILT = { to: 0.2, slice: 0.03, ways: 8 };
/** The hand held out: from how far off the leg it begins to (m), how far off it is then kept (m: his trousers stand
 *  out of the leg's round), how fast it comes back once the hilt is clear (a second), and the most it goes (m); and the
 *  most of what his arm's joints take back of that it makes up for (m). */
export const OFF_LEG = { eases: 0.03, clear: 0.01, back: 9, most: 0.14, makesUp: 0.05 };

const WAYS = Array.from({ length: HILT.ways }, (_, way) => {
  const round = way / HILT.ways * Math.PI * 2;
  return { x: Math.cos(round), z: Math.sin(round) };
});

/** The corners that stand out furthest of a weapon's hilt, of all of its `points` (its own frame, its blade up y; one
 *  vector may be given over and over). It makes nothing a point: with a text key for each, two swords took 9 ms. */
export function hiltOf(points: Iterable<Vec3>): Vec3[] {
  const slices = new Map<number, { out: number; at: Vec3 }[]>();
  for (const point of points) {
    if (point.y > HILT.to) continue;
    const slice = Math.floor(point.y / HILT.slice);
    let furthest = slices.get(slice);
    if (!furthest) slices.set(slice, furthest = WAYS.map(() => ({ out: -Infinity, at: new Vec3() })));
    for (let way = 0; way < HILT.ways; way++) {
      const out = point.x * WAYS[way].x + point.z * WAYS[way].z;
      if (out <= furthest[way].out) continue;
      furthest[way].out = out;
      furthest[way].at.copy(point);
    }
  }
  const corners = [...slices.values()].flat().map(({ at }) => at);
  return corners.filter((corner, i) => corners.findIndex((other) => other.equals(corner)) === i);
}

const _along = new Vec3(), _way = new Vec3(), _corner = new Vec3(), _from = new Vec3();

/** The place on `link`'s bone nearest `point`, in `out`. */
function onBone(link: Link, point: Vec3, out: Vec3): Vec3 {
  _along.subVectors(link.b, link.a);
  const share = out.subVectors(point, link.a).dot(_along) / _along.lengthSq();
  return out.copy(link.a).addScaledVector(_along, Math.min(1, Math.max(0, share)));
}

/** How far `corner` goes along the unit `way` to be `round` off the bone at `from` (less than 0, clear of it by so much
 *  along that way; -Infinity, never in it): the nearest way out turned over as the pommel passed the bone's middle, and
 *  the hand went from one side of his leg to the other. */
function goesOut(corner: Vec3, from: Vec3, way: Vec3, round: number): number {
  const off = _corner.subVectors(corner, from);
  const along = off.dot(way), across = round * round - (off.lengthSq() - along * along);
  return across <= 0 ? -Infinity : Math.sqrt(across) - along;
}

export class HiltOffLeg {
  /** how far the hand is held out now (m, in the world) */
  private readonly out = new Vec3();
  private readonly wants = new Vec3();
  /** where the hand was sent, and how far short of there his arm, fitted within its joints' ranges, left it last frame */
  private readonly sent = new Vec3();
  private readonly short = new Vec3();
  private readonly at = new Vec3();

  /** How far a hand at `hand` goes (m, in the world; its own vector, kept) so the `hilt` it holds, its corners placed by
   *  `placed`, is out of his `legs`; `scale` how much larger than the rig he is. */
  hold(
    hilt: readonly Vec3[], placed: Mat4, hand: Vec3, legs: readonly Link[], scale: number, dt: number,
  ): Vec3 {
    this.wants.set(0, 0, 0);
    let most = 0;
    for (const leg of legs) {
      _way.subVectors(hand, onBone(leg, hand, _from));
      if (_way.lengthSq() < 1e-6) continue;
      _way.normalize();
      let over = -Infinity;
      for (const corner of hilt) {
        this.at.copy(corner).applyMatrix4(placed);
        over = Math.max(over, goesOut(this.at, onBone(leg, this.at, _from), _way, leg.r + OFF_LEG.clear * scale));
      }
      const goes = Math.min(OFF_LEG.most * scale, strapGives(over, OFF_LEG.eases * scale));
      if (goes <= most) continue;
      most = goes;
      this.wants.copy(_way).multiplyScalar(goes);
    }
    // (his arm fitted within its ranges took the hand 1 to 3 cm of it back, the pommel in his leg again: that much more
    // is asked for, as it changes little from frame to frame)
    this.wants.addScaledVector(this.short, Math.min(1, most / (OFF_LEG.eases * scale)));
    // (out at once, as the leg asks; back in over a few frames)
    const back = this.wants.lengthSq() >= this.out.lengthSq() ? 1 : 1 - Math.exp(-OFF_LEG.back * dt);
    this.out.lerp(this.wants, back);
    this.sent.addVectors(hand, this.out);
    return this.out;
  }

  /** Reads where his arm, now fitted, has the hand, `at` (the world). */
  fitted(at: Vec3, scale: number): void {
    const by = this.short.subVectors(this.sent, at).length();
    this.short.multiplyScalar(Math.min(1, OFF_LEG.makesUp * scale / Math.max(1e-6, by)));
  }

  /** The hand let back in, no hilt of its to keep out. */
  letIn(dt: number): Vec3 {
    this.short.set(0, 0, 0);
    return this.out.multiplyScalar(this.out.lengthSq() < 1e-8 ? 0 : Math.exp(-OFF_LEG.back * dt));
  }

  reset(): void {
    this.out.set(0, 0, 0);
    this.short.set(0, 0, 0);
  }
}
