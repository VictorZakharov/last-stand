// The parts of a body run together into one distance (form/bodyForm.ts): each joined to the rest by its blend, the cuts
// taken away after, and what is laid over last. A body has hundreds of parts and is asked its distance millions of
// times, so a part is asked only where it can change the answer, and a field of the parts near a ball (`near`) holds
// only those, a long one cut to its spans there.
import { Mat4, Vec3 } from '../../../engine/api/index.ts';
import { BOUND_SHARE, smax, smin, type Part, type Shape } from '../sdf.ts';

/** A part that may be laid after everything cut (an eyelid in its socket). */
export interface LaidPart extends Part { over?: boolean }

/** A part ready to be asked: its frame's numbers, its holding sphere in the body's frame, and how far from that sphere
 *  a point must be for the part to be `1 / per` m or more off it. */
interface Asked {
  shape: Shape;
  frame: Float64Array;
  blend: number;
  x: number; y: number; z: number;
  radius: number;
  per: number;
  /** how much larger the part's own frame measures than the body's (a hand laid 2.4 times its size: 1 / 2.4) */
  scale: number;
  cut: boolean;
  over: boolean;
}

/** how far from the surface a field of the parts near a ball keeps its distances right (m): beyond, only its sign */
const KEPT = 0.03;

const ready = new WeakMap<LaidPart, Asked>();

function askedOf(part: LaidPart): Asked {
  let asked = ready.get(part);
  if (asked) return asked;
  const { frame, shape, blend } = part;
  const scale = Math.min(...[0, 4, 8].map((c) => Math.hypot(frame[c], frame[c + 1], frame[c + 2])));
  const at = new Vec3(...shape.centre).applyMatrix4(new Mat4().fromArray(frame).invert());
  asked = {
    shape, frame, blend, x: at.x, y: at.y, z: at.z, radius: shape.radius / scale, per: 1 / (BOUND_SHARE * scale),
    scale, cut: !!part.cut, over: !part.cut && !!part.over,
  };
  ready.set(part, asked);
  part.at = [at.x, at.y, at.z];
  return asked;
}

/** The distance to a body's parts joined, at a point (m). */
export interface Joined {
  (x: number, y: number, z: number): number;
  /** the same near the ball round (x, y, z) alone: right within `KEPT` of the surface there */
  near(x: number, y: number, z: number, radius: number): Joined;
}

export const joined = (parts: LaidPart[]): Joined => joinedOf(parts.map(askedOf));

function joinedOf(parts: Asked[]): Joined {
  const bodies = parts.filter((part) => !part.cut && !part.over);
  const cuts = parts.filter((part) => part.cut);
  const overs = parts.filter((part) => part.over);
  const field = (x: number, y: number, z: number): number => {
    let d = 1;
    for (let i = 0; i < bodies.length; i++) {
      const part = bodies[i];
      if (!beyond(part, x, y, z, d + part.blend)) d = smin(d, distanceTo(part, x, y, z), part.blend);
    }
    for (let i = 0; i < cuts.length; i++) {
      const part = cuts[i];
      if (!beyond(part, x, y, z, Math.abs(d) + part.blend)) d = smax(d, -distanceTo(part, x, y, z), part.blend);
    }
    for (let i = 0; i < overs.length; i++) {
      const part = overs[i];
      const reach = Math.max(0, d) + part.blend;
      if (!beyond(part, x, y, z, reach)) d = smin(d, distanceTo(part, x, y, z), part.blend);
    }
    return d;
  };
  const near = (x: number, y: number, z: number, radius: number): Joined => {
    const kept: Asked[] = [];
    for (const part of parts) {
      const reach = KEPT + part.blend;
      if (beyond(part, x, y, z, reach + radius / part.per)) continue;
      if (!part.shape.near) {
        kept.push(part);
        continue;
      }
      const e = part.frame;
      const shape = part.shape.near(
        e[0] * x + e[4] * y + e[8] * z + e[12],
        e[1] * x + e[5] * y + e[9] * z + e[13],
        e[2] * x + e[6] * y + e[10] * z + e[14],
        reach + radius * part.scale,
      );
      if (shape) kept.push(shape === part.shape ? part : { ...part, shape });
    }
    return joinedOf(kept);
  };
  return Object.assign(field, { near });
}

/** Whether `part` is surely further than `reach` from a point. */
function beyond(part: Asked, x: number, y: number, z: number, reach: number): boolean {
  const dx = x - part.x;
  const dy = y - part.y;
  const dz = z - part.z;
  const out = part.radius + reach * part.per;
  return out > 0 && dx * dx + dy * dy + dz * dz > out * out;
}

function distanceTo(part: Asked, x: number, y: number, z: number): number {
  const e = part.frame;
  return part.shape.distance(
    e[0] * x + e[4] * y + e[8] * z + e[12],
    e[1] * x + e[5] * y + e[9] * z + e[13],
    e[2] * x + e[6] * y + e[10] * z + e[14],
  );
}
