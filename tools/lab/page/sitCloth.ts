// His legs through his skirts as he sits (tools/lab `sit`): every triangle of each skirt (its corners, its edges'
// middles and its middle) read against the thighs and shins, capsules at their drawn radii, as `armsInLegs.ts`
// reads the arms. A point of the cloth inside a leg is where the leg shows through it. From play: "knees clipping
// through robe when sitting near fire"; the skirts' wander and jerks were read, never what they cover. The canary
// reads a point at the left knee's joint, which must read deep in the leg.
import { Vec3 } from './sceneApi.ts';
import type { Joints } from '../../../src/entities/models/rig';
import { capsuleDepth } from './bodyDepth';
import { legsOf, type LegPart } from './armsInLegs';
import type { Followed } from './coat';

/** a cloth point this far inside a leg's capsule is the leg through the cloth (m): the drape stands off its collider */
export const THROUGH_FROM = 0.015;
/** the cloth this far under a skirt's top is under his belt and at his hip's own crease, unseen (m) */
const UNDER_BELT = 0.095;
/** the canary's point at the knee's joint must read at least this deep (m) */
const CANARY_DEEP = 0.04;

/** The deepest a leg went through a skirt on a frame: the skirt, the leg's part, how deep (m). */
export interface LegThrough {
  skirt: string;
  leg: string;
  depth: number;
  /** how far below the skirt's top that point is (m) */
  below: number;
}

const _a = new Vec3(), _b = new Vec3(), _c = new Vec3(), _p = new Vec3();

/** The deepest point of any skirt (the hood left out) inside a leg now, or none. */
export function legsThrough(joints: Joints, skirts: Followed[]): LegThrough | null {
  joints.root.updateMatrixWorld(true);
  const legs = legsOf(joints);
  let deepest: LegThrough | null = null;
  for (const skirt of skirts) {
    if (skirt.geometry.name === 'hood') continue;
    const found = deepestOf(skirt, legs);
    if (found && (!deepest || found.depth > deepest.depth)) deepest = found;
  }
  return deepest;
}

/** The canary: a point at the left knee's joint read against the legs. As words, `caught ...` or `missed ...`. */
export function legsThroughCanary(joints: Joints): string {
  joints.root.updateMatrixWorld(true);
  const knee = joints.kneeL.getWorldPosition(new Vec3());
  const depth = Math.max(...legsOf(joints).map((leg) => capsuleDepth(knee, leg.from, leg.to, leg.radius)));
  const read = `a cloth point at the left knee read ${(depth * 100).toFixed(1)} cm into the leg`;
  return `${depth >= CANARY_DEEP ? 'caught' : 'missed'}: ${read}`;
}

/** a cloth's points where they are in the world, and how deep each is in the
 * leg it's deepest in: kept to be written over */
let points = new Float64Array(0);
let depths = new Float64Array(0);

/** The leg `point` is deepest in, and how deep. */
function intoLegs(point: Vec3, legs: LegPart[]): { leg: LegPart; depth: number } {
  let leg = legs[0];
  let depth = -Infinity;
  for (const each of legs) {
    const into = capsuleDepth(point, each.from, each.to, each.radius);
    if (into <= depth) continue;
    depth = into;
    leg = each;
  }
  return { leg, depth };
}

/** Every point of `skirt` put in the world and read against the legs, once each. */
function readPoints(skirt: Followed, legs: LegPart[]): void {
  const at = skirt.geometry.attributes.position;
  if (depths.length < at.count) {
    points = new Float64Array(at.count * 3);
    depths = new Float64Array(at.count);
  }
  for (let i = 0; i < at.count; i++) {
    _p.fromBufferAttribute(at, i).applyMatrix4(skirt.mesh.matrixWorld);
    points[i * 3] = _p.x;
    points[i * 3 + 1] = _p.y;
    points[i * 3 + 2] = _p.z;
    depths[i] = intoLegs(_p, legs).depth;
  }
}

const pointAt = (into: Vec3, i: number): Vec3 => into.set(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);

/** A skirt's deepest point in any leg: each triangle's corners, its edges'
 * middles and its middle. A depth changes by no
 *  more than the way between two points, so a triangle none of whose points can pass the deepest yet isn't read. */
function deepestOf(skirt: Followed, legs: LegPart[]): LegThrough | null {
  const index = skirt.geometry.getIndex()!;
  readPoints(skirt, legs);
  let best: LegThrough | null = null;
  const top = points[1];
  const read = (point: Vec3) => {
    if (top - point.y < UNDER_BELT) return;
    const { leg, depth } = intoLegs(point, legs);
    if (!best || depth > best.depth) best = { skirt: skirt.name, leg: leg.name, depth, below: top - point.y };
  };
  const deepest = () => (best ? (best as LegThrough).depth : -Infinity);
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    pointAt(_a, a);
    pointAt(_b, b);
    pointAt(_c, c);
    const longest = Math.max(_a.distanceTo(_b), _b.distanceTo(_c), _c.distanceTo(_a));
    if (Math.min(depths[a], depths[b], depths[c]) + longest <= deepest()) continue;
    read(_a);
    read(_b);
    read(_c);
    read(_p.copy(_a).add(_b).multiplyScalar(0.5));
    read(_p.copy(_b).add(_c).multiplyScalar(0.5));
    read(_p.copy(_c).add(_a).multiplyScalar(0.5));
    read(_p.copy(_a).add(_b).add(_c).divideScalar(3));
  }
  return best;
}
