// His coat over his legs as he runs (`lab stride`): the deepest a leg goes through the cloth (`legsThrough`, which
// `lab sit` reads him by), and how much of a thigh a coat cut past the knee leaves bare. From a reviewer of the Mage
// strafing: his whole thigh burst out of the side of the robe as he stepped wide, its hem dragged up to his hip and
// back in three frames. The cloth then lies round the thigh like a cuff, hardly in it, so the depth alone says little.
import { Vec3 } from './sceneApi.ts';
import type { Joints } from '../../../src/entities/models/rig';
import { skirtsOf, type Followed } from './coat';
import { legsThrough } from './sitCloth';

/** How his coat lies over his legs on a frame (m). */
export interface CoatOver {
  /** the deepest a leg is through the cloth */
  into: number;
  /** the most of a thigh showing, up from the knee, where the cloth is cut to cover it */
  bare: number;
}

/** a coat this much longer than the thigh covers the knee (m) */
const PAST_KNEE = 0.08;
/** a thigh is read at this many places from its middle to the knee */
const PLACES = 8;
/** cloth this close about a thigh's middle line still covers it (m): the breeches' own half width */
const LEG_HALF = 0.05;
/** and no further off than this: past it, it is the coat's other side (m) */
const FAR_SIDE = 0.45;
/** the canary's thigh, its coat gathered up to the belt, must read at least this bare (m) */
const CANARY_BARE = 0.15;

const _hip = new Vec3(), _knee = new Vec3(), _from = new Vec3(), _way = new Vec3();
const _a = new Vec3(), _b = new Vec3(), _c = new Vec3(), _ab = new Vec3(), _ac = new Vec3(), _n = new Vec3();

/** A coat's points in the world, three numbers each. */
function worldPoints({ mesh, geometry }: Followed): Float64Array {
  const at = geometry.attributes.position;
  const points = new Float64Array(at.count * 3);
  for (let i = 0; i < at.count; i++) {
    _a.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
    points.set([_a.x, _a.y, _a.z], i * 3);
  }
  return points;
}

const pointAt = (into: Vec3, points: Float64Array, i: number): Vec3 =>
  into.set(points[i * 3], points[i * 3 + 1], points[i * 3 + 2]);

/** How far down the cloth it is from its top to its hem, along its first column. */
function lengthOf(points: Float64Array, cols: number): number {
  let length = 0;
  for (let i = cols; i < points.length / 3; i += cols) {
    length += pointAt(_a, points, i).distanceTo(pointAt(_b, points, i - cols));
  }
  return length;
}

/** How far from `_from` along `_way` the triangle `_a`, `_b`, `_c` is met, or Infinity. */
function metAt(): number {
  _ab.subVectors(_b, _a);
  _ac.subVectors(_c, _a);
  _n.crossVectors(_way, _ac);
  const facing = _ab.dot(_n);
  if (Math.abs(facing) < 1e-10) return Infinity;
  const off = _hip.subVectors(_from, _a);
  const u = off.dot(_n) / facing;
  if (u < 0 || u > 1) return Infinity;
  off.cross(_ab);
  const v = _way.dot(off) / facing;
  return v < 0 || u + v > 1 ? Infinity : _ac.dot(off) / facing;
}

/** Whether any of the coat lies over the thigh at `_from`, looking out along `_way`. */
function covered(points: Float64Array, index: ArrayLike<number>): boolean {
  for (let i = 0; i < index.length; i += 3) {
    pointAt(_a, points, index[i]);
    pointAt(_b, points, index[i + 1]);
    pointAt(_c, points, index[i + 2]);
    const far = metAt();
    if (far > LEG_HALF && far < FAR_SIDE) return true;
  }
  return false;
}

/** How much of `side`'s thigh shows on its outside, up from the knee (m). */
function bareOf(joints: Joints, side: 'L' | 'R', coat: Followed, points: Float64Array): number {
  const hip = joints[`thigh${side}`].getWorldPosition(new Vec3());
  joints[`knee${side}`].getWorldPosition(_knee);
  const thigh = hip.distanceTo(_knee);
  if (lengthOf(points, coat.cols) < thigh + PAST_KNEE) return 0;
  // (straight out to his side, square to the thigh)
  const along = _knee.clone().sub(hip).divideScalar(thigh);
  const out = new Vec3(side === 'L' ? 1 : -1, 0, 0).transformDirection(joints.hips.matrixWorld);
  _way.copy(out).addScaledVector(along, -out.dot(along)).normalize();
  const index = coat.geometry.getIndex()!.array;
  for (let place = 0; place <= PLACES; place++) {
    const down = 0.5 + 0.5 * place / PLACES;
    _from.copy(hip).addScaledVector(along, thigh * down);
    if (!covered(points, index)) return thigh * (1 - down) + thigh / PLACES / 2;
  }
  return 0;
}

/** How his coat lies over his legs now: nothing for a hero with none. */
export function coatOver(joints: Joints): CoatOver | undefined {
  const coats = coatsOf(joints);
  if (!coats.length) return undefined;
  joints.root.updateMatrixWorld(true);
  const bare = coats.flatMap((coat) => {
    const points = worldPoints(coat);
    return [bareOf(joints, 'L', coat, points), bareOf(joints, 'R', coat, points)];
  });
  return { into: Math.max(0, legsThrough(joints, coats)?.depth ?? 0), bare: Math.max(...bare) };
}

/** Each coat he wears, once: its lining shares its cloth. */
function coatsOf(joints: Joints): Followed[] {
  const all = skirtsOf(joints.root).filter(({ geometry }) => geometry.name === 'skirt');
  return all.filter((coat, i) => all.findIndex(({ geometry }) => geometry === coat.geometry) === i);
}

/** The canary: his coat gathered up to his belt for a reading, then let down. As words, `caught ...` or `missed ...`;
 *  nothing for a hero whose coat stops above the knee. */
export function coatCanary(joints: Joints): string | undefined {
  const long = coatsOf(joints).find((coat) => lengthOf(worldPoints(coat), coat.cols) > 0.5);
  if (!long) return undefined;
  const place = long.geometry.attributes.position.array as Float32Array;
  const kept = place.slice();
  for (let i = 0; i < place.length; i += 3) {
    // (gathered in folds, as long as it was, so it still reads as a coat cut past the knee)
    const row = Math.floor(i / 3 / long.cols);
    place[i + 1] = kept[1] - (row % 2 ? 0.06 : 0);
  }
  const bare = coatOver(joints)?.bare ?? 0;
  place.set(kept);
  return `${bare >= CANARY_BARE ? 'caught' : 'missed'}: his coat gathered at his belt read ${(bare * 100).toFixed(1)} `
    + 'cm of a thigh bare';
}
