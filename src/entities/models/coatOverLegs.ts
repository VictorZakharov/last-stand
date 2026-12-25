// A long coat kept outside the legs under it, as it's drawn (Brother Hollis's as he sits and rises). His coat is one of
// two shapes, hanging and sat, blended by how far down he is, and only the hanging one was pushed out by his legs: once
// his feet stood where they were while he sat down over them, his boots came out through the blend's front and side. So
// each ring of the coat, in whatever shape it's in, is pushed out as far as a leg crossing it comes, the rings above with
// it, drawn in to the waist, and the cloth below hangs plumb from what holds it out (`hang`).
import { Quat, Vec3, type Attribute, type Mesh } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, smooth } from '../../util';
import type { Joints } from './rig';

/** How the coat is kept off his legs. Lengths in m.
 *  - `shin`, `knee`, `thigh`: a leg's half thickness, his boot's turned top (8 cm round its bone) and a finger's room.
 *    Over the first `boot` of his shin, a share of it, it grows from `knee` to `shin`: as thick at the knee, the cloth
 *    stood over each knee of his as a shelf, on his feet too.
 *  - `square` to `through`: between which slants of a leg to a ring (1 a leg straight through it) its points go square
 *    to the leg, not straight out from the ring. Straight out, the cloth under his thigh was pushed down along his shin
 *    and folded in the crook of his knee.
 *  - `side`: how far to a leg's side a push fades out over. `within`: how far from a ring's middle a leg still counts
 *    as inside it, fading over `past`.
 *  - `down`, `up`: how much less a ring is pushed than the one over it (at his back, where nothing hangs plumb: he sits
 *    on it) and than the one under it.
 *  - `flares`: how far ahead of what holds it out the cloth may hang, its own cut (5 cm wider at the hem than at the
 *    waist). `rises`, `settles`: how far from his feet and from his seat that starts to hold (sat, it lies as cut).
 *  - `falls`: how fast the cloth comes back once a leg lets go of it (m/s). With his boot stepping in under it, its hem
 *    fell in 24 cm in a tenth of a second.
 *  - `trim`: how far its trim lies off it where it's pushed out. */
const OVER = tunable('coatOverLegs', {
  shin: 0.1, knee: 0.06, boot: 0.2, thigh: 0.05, square: 0.6, through: 0.9, side: 0.13, within: 0.6, past: 0.15,
  down: 0, up: 0.009, flares: 0.05, rises: 0.1, settles: 0.3, falls: 0.6, trim: 0.004,
});
/** the coat's rings from the waist left as they are: his hips fill them */
const WAIST_RINGS = 4;
/** how many times the pushes are evened down the coat */
const EVENED = 3;
/** how many points round it a leg's push is spread to and evened over (some 3 cm each): pushed out at one point alone,
 *  the cloth stood over his knee as a spike */
const ROUNDED = tunable('coatOverLegsRounded', { points: 1 });
/** where round him the cloth hangs free, by how far ahead its way out lies (from `from`, wholly `over` on): his front
 *  and sides, not his back */
const FREE = { from: -0.35, over: 0.5 };
/** how many times how far the cloth goes is evened round each ring: each line of it hung on its own, it creased along the
 *  front's seam, where his knees hold one side of it out and nothing the other */
const EVENED_ROUND = 4;
/** legs moved less than this since the last frame leave the coat as it was (m) */
const STILL = 1e-4;

/** The cords a coat is trimmed with: the ring and the point round it each place along them lies on (two numbers a place,
 *  between two rings or points a share of the way), and how many points each has round the cord there. */
export interface TrimLies { on: Float32Array; round: number }

/** What keeps a coat outside `j`'s legs, a frame: `skirt` is `rings` rings of `around` points each, waist to hem (the last
 *  point of a ring the first again), and `hem` its trim, drawn along the cloth where `lies` says. Call it once the
 *  legs are posed and the coat has its shape, with how far down he is (0 to 1) and the frame's time (s). */
export function coatOverLegs(j: Joints, skirt: Mesh, hem: Mesh, lies: TrimLies, rings: number,
  around: number): (sit: number, dt: number) => void {
  const cloth = skirt.geometry.attributes.position as Attribute, light = skirt.geometry.attributes.normal as Attribute;
  const trim = hem.geometry.attributes.position as Attribute;
  if (cloth.count !== rings * around) throw new Error(`a coat of ${rings} rings of ${around} has ${cloth.count} points`);
  const places = lies.on.length / 2;
  if (trim.count !== places * lies.round) throw new Error(`a coat's trim of ${places} places has ${trim.count} points`);
  /** how far each point is pushed out from its ring's middle (m) */
  const pushes = new Float32Array(cloth.count);
  /** of that, what clears his legs: evening the pushes never takes a point back in past it */
  const needs = new Float32Array(cloth.count);
  /** the four points round each: over it, under it and either side (each its own where the cloth ends) */
  const beside = pointsBeside(rings, around);
  const spread = new Float32Array(cloth.count), cleared = new Float32Array(cloth.count);
  /** the way each point goes (the hips' frame) */
  const ways = new Float32Array(cloth.count * 3);
  /** how far each point stood from the coat's shape as the last frame left it, and whether any is still on its way back */
  const offsets = new Float32Array(cloth.count * 3);
  let falling = false;
  /** a ring's, as they're evened */
  const off = new Float32Array(around * 3);
  /** the coat's shape before any push, and its version as this last left it */
  const shape = new Float32Array(cloth.count * 3);
  /** each point of the trim's cords from the cord's middle there */
  const roundCord = roundOf(trim, lies);
  let left = -1, pushed = false;
  const middles = Array.from({ length: rings }, () => new Vec3());
  const chain = [0, 1].map(() => [new Vec3(), new Vec3(), new Vec3()]);
  const chainWas = chain.map((points) => points.map(() => new Vec3(Infinity, 0, 0)));
  const along = new Vec3(), crossing = new Vec3(), out = new Vec3();
  /** the way a leg's bone lies */
  const bone = new Vec3();
  /** straight down, ahead along the floor, and each point's way out along the floor by where it is round the hem (the
   *  hips' frame: he bows as he sits), with how free the cloth hangs there */
  const down = new Vec3(), ahead = new Vec3(), turned = new Quat();
  const outs = Array.from({ length: around }, () => ({ level: new Vec3(), free: 0 }));

  /** whether either leg moved (its joints in the hips' frame) since the last frame */
  const legsMoved = (): boolean => {
    j.root.updateMatrixWorld(true);
    let moved = false;
    for (const [side, joints] of [[j.thighL, j.kneeL, j.ankleL], [j.thighR, j.kneeR, j.ankleR]].entries()) {
      for (const [at, joint] of joints.entries()) {
        const point = j.hips.worldToLocal(joint.getWorldPosition(chain[side][at]));
        if (point.distanceTo(chainWas[side][at]) > STILL) moved = true;
      }
    }
    if (moved) chain.forEach((points, side) => points.forEach((point, at) => chainWas[side][at].copy(point)));
    return moved;
  };

  /** how far each of the ring's points is to go to be past a leg crossing it, lying from `from` to `to` and `top` thick
   *  at its top, `half` below it: its way out followed to where it leaves the leg */
  const pushRing = (ring: number, from: Vec3, to: Vec3, top: number, half: number): void => {
    const inside = 1 - smooth(clamp((crossing.length() - OVER.within) / OVER.past, 0, 1));
    const length = bone.subVectors(to, from).length();
    bone.multiplyScalar(1 / length);
    const lying = 1 - smooth(clamp((Math.abs(bone.dot(along)) - OVER.square) / (OVER.through - OVER.square), 0, 1));
    // (in plain numbers: some 5,000 points a frame, and with vectors this was two thirds of what the coat costs)
    const { x: bx, y: by, z: bz } = bone;
    for (let i = 0; i < around; i++) {
      const point = ring * around + i, at = point * 3;
      const reach = outward(ring, i);
      let { x, y, z } = out;
      const onBone = (x * bx + y * by + z * bz) * lying;
      x -= bx * onBone; y -= by * onBone; z -= bz * onBone;
      const size = 1 / Math.sqrt(x * x + y * y + z * z);
      x *= size; y *= size; z *= size;
      // (its way out and its place, both seen along the bone)
      const wayAlong = x * bx + y * by + z * bz;
      const wx = x - bx * wayAlong, wy = y - by * wayAlong, wz = z - bz * wayAlong;
      let px = shape[at] - from.x, py = shape[at + 1] - from.y, pz = shape[at + 2] - from.z;
      const placeAlong = px * bx + py * by + pz * bz;
      px -= bx * placeAlong; py -= by * placeAlong; pz -= bz * placeAlong;
      const long = Math.max(wx * wx + wy * wy + wz * wz, 1e-4), nearest = -(px * wx + py * wy + pz * wz) / long;
      if (nearest + reach <= 0) continue;
      const thick = top + (half - top) * smooth(clamp((placeAlong + wayAlong * nearest) / length / OVER.boot, 0, 1));
      const aside = Math.sqrt((px + wx * nearest) ** 2 + (py + wy * nearest) ** 2 + (pz + wz * nearest) ** 2);
      if (aside >= thick + OVER.side) continue;
      const leaves = nearest + Math.sqrt(Math.max(thick * thick - aside * aside, 0) / long);
      if (leaves <= 0) continue;
      const need = leaves * inside * (1 - smooth(clamp((aside - thick) / OVER.side, 0, 1)));
      if (need <= needs[point]) continue;
      needs[point] = need;
      ways[at] = x; ways[at + 1] = y; ways[at + 2] = z;
    }
  };
  /** the way out from the ring's middle to its point `i` (in `out`), and how far that is */
  const outward = (ring: number, i: number): number => {
    const at = (ring * around + i) * 3, middle = middles[ring];
    out.set(shape[at] - middle.x, shape[at + 1] - middle.y, shape[at + 2] - middle.z);
    const reach = Math.max(out.length(), 1e-4);
    out.multiplyScalar(1 / reach);
    return reach;
  };
  /** each point round the coat's way out along the floor, from the middle of the hem, and how free it hangs */
  const facingOut = (): void => {
    ahead.set(0, 0, 1).addScaledVector(down, -down.z).normalize();
    for (const [i, { level }] of outs.entries()) {
      outward(rings - 1, i);
      level.copy(out).addScaledVector(down, -out.dot(down)).normalize();
      outs[i].free = smooth(clamp((level.dot(ahead) - FREE.from) / FREE.over, 0, 1));
    }
  };
  /** a point that clears no leg goes the way of the one that carries it: gone its own, the cloth under his thigh was
   *  carried down his shin */
  const goWith = (point: number, other: number): void => {
    if (needs[point] <= 0) ways.copyWithin(point * 3, other * 3, other * 3 + 3);
  };
  /** what clears his legs spread to the points round it, then evened, where the cloth hangs free, or all round on his feet
   *  (in the crook of his knee, sat, it carried the cloth through his boot): nowhere less than it was */
  const roundOver = (sit: number): void => {
    const onFeet = 1 - smooth(clamp(sit / OVER.settles, 0, 1));
    const from = WAIST_RINGS * around;
    cleared.set(needs);
    for (let pass = 0; pass < ROUNDED.points; pass++) {
      spread.set(needs);
      for (let point = from; point < needs.length; point++) {
        let most = point;
        for (let side = point * 4; side < point * 4 + 4; side++) if (spread[beside[side]] > spread[most]) most = beside[side];
        if (most === point) continue;
        goWith(point, most);
        needs[point] = spread[most];
      }
    }
    for (let pass = 0; pass < ROUNDED.points; pass++) {
      spread.set(needs);
      for (let point = from; point < needs.length; point++) {
        const side = point * 4;
        needs[point] = (spread[point] * 4 + spread[beside[side]] + spread[beside[side + 1]] + spread[beside[side + 2]]
          + spread[beside[side + 3]]) / 8;
      }
    }
    for (let point = from; point < needs.length; point++) {
      const own = cleared[point];
      needs[point] = own + Math.max(needs[point] - own, 0) * Math.max(outs[point % around].free, onFeet);
    }
  };
  /** the pushes carried up the coat, and down his back, and evened: a ring alone pushed out stood as a point at his knee */
  const drape = (): void => {
    pushes.set(needs);
    for (let point = around; point < pushes.length; point++) {
      const carried = (pushes[point - around] - OVER.down) * (1 - outs[point % around].free);
      if (carried <= pushes[point]) continue;
      pushes[point] = carried;
      goWith(point, point - around);
    }
    for (let point = pushes.length - around - 1; point >= 0; point--) {
      const carried = pushes[point + around] - OVER.up;
      if (carried <= pushes[point]) continue;
      pushes[point] = carried;
      goWith(point, point + around);
    }
    for (let i = 0; i < around; i++) for (let pass = 0; pass < EVENED; pass++) {
      let over = pushes[i];
      for (let point = around + i; point < pushes.length - around; point += around) {
        const own = pushes[point];
        pushes[point] = Math.max((over + 2 * own + pushes[point + around]) / 4, needs[point]);
        over = own;
      }
    }
  };
  /** `points` at their shape pushed out; whether any was */
  const pushOut = (points: Float32Array): boolean => {
    let any = false;
    for (let point = 0; point < pushes.length; point++) {
      const push = pushes[point], at = point * 3;
      if (push <= 0) continue;
      any = true;
      for (let axis = at; axis < at + 3; axis++) points[axis] = shape[axis] + ways[axis] * push;
    }
    return any;
  };

  /** `points` hung plumb below what holds them out, at his front and his sides: neither drawn in under it (round his knee
   *  it stood as a ball) nor out ahead of it (as he rose half in his seat's shape, its front jutted 22 cm past his knees
   *  and its hem spread from 54 to 79 cm, then fell in at 4 m/s), but where a leg is in the way; `plumb` of the way */
  const hang = (points: Float32Array, plumb: number): void => {
    for (const [i, { level, free }] of outs.entries()) {
      if (free <= 0) continue;
      const { x, y, z } = level;
      const reachOf = (from: Float32Array, at: number): number => from[at] * x + from[at + 1] * y + from[at + 2] * z;
      let most = reachOf(points, (WAIST_RINGS * around + i) * 3) + OVER.flares;
      for (const [, knee] of chain) most = Math.max(most, knee.dot(level) + OVER.shin);
      const shins = chain.map(([, knee, ankle]) => ({
        from: knee.dot(down), long: Math.max(ankle.dot(down) - knee.dot(down), 0.1), knee: knee.dot(level), ankle: ankle.dot(level),
      }));
      let held = -Infinity;
      for (let point = WAIST_RINGS * around + i; point < pushes.length; point += around) {
        const at = point * 3, reach = reachOf(points, at);
        let hung = reach;
        if (held > hung) hung += (held - hung) * free;
        // (a shin slanting out past his knee holds the cloth out as far as it is at that height)
        const low = points[at] * down.x + points[at + 1] * down.y + points[at + 2] * down.z;
        let out = most;
        for (const { from, long, knee, ankle } of shins) {
          out = Math.max(out, knee + (ankle - knee) * clamp((low - from) / long, 0, 1) + OVER.shin);
        }
        if (hung > out) hung -= (hung - out) * free * plumb;
        if (needs[point] > 0) hung = Math.max(hung, reachOf(shape, at) + reachOf(ways, at) * needs[point]);
        held = Math.max(held, hung);
        const by = hung - reach;
        points[at] += x * by; points[at + 1] += y * by; points[at + 2] += z * by;
      }
    }
  };

  /** how far `points` stand off the coat's shape evened round each ring (its last point the first again), `share` of
   *  the way */
  const evenRound = (points: Float32Array, share: number): void => {
    const row = around * 3, last = row - 3;
    for (let from = WAIST_RINGS * row; from < points.length; from += row) {
      for (let at = 0; at < row; at++) off[at] = points[from + at] - shape[from + at];
      for (let pass = 0; pass < EVENED_ROUND; pass++) for (let axis = 0; axis < 3; axis++) {
        const first = off[axis];
        let before = off[last - 3 + axis];
        for (let at = axis; at < last; at += 3) {
          const own = off[at], next = at + 3 < last ? off[at + 3] : first;
          off[at] = (before + 2 * own + next) / 4;
          before = own;
        }
        off[last + axis] = off[axis];
      }
      for (let at = 0; at < row; at++) points[from + at] += (shape[from + at] + off[at] - points[from + at]) * share;
    }
  };
  /** `points` no more than `most` from where they stood off the coat's shape the last frame (m), but where a leg holds
   *  them out farther */
  const ease = (points: Float32Array, most: number): void => {
    falling = false;
    for (let point = 0; point < pushes.length; point++) {
      const at = point * 3;
      let x = points[at] - shape[at] - offsets[at], y = points[at + 1] - shape[at + 1] - offsets[at + 1];
      let z = points[at + 2] - shape[at + 2] - offsets[at + 2];
      const far = Math.sqrt(x * x + y * y + z * z);
      if (far > most) {
        falling = true;
        const share = most / far;
        x *= share; y *= share; z *= share;
      }
      x += offsets[at]; y += offsets[at + 1]; z += offsets[at + 2];
      const short = needs[point] - (x * ways[at] + y * ways[at + 1] + z * ways[at + 2]);
      if (needs[point] > 0 && short > 0) { x += ways[at] * short; y += ways[at + 1] * short; z += ways[at + 2] * short; }
      offsets[at] = x; offsets[at + 1] = y; offsets[at + 2] = z;
      points[at] = shape[at] + x; points[at + 1] = shape[at + 1] + y; points[at + 2] = shape[at + 2] + z;
    }
  };

  /** the trim along the cloth as it's drawn, a hair off it where it's pushed (laid on it, the front's cord sank in where
   *  it bends). Tied to the corner of the cloth nearest it as he sits, the hem's cord hung 6 cm off it beside the cut */
  const trimAlong = (points: Float32Array): void => {
    const edge = trim.array as Float32Array, facing = light.array as Float32Array, { on, round } = lies;
    for (let place = 0; place < places; place++) {
      const ring = Math.min(Math.floor(on[place * 2]), rings - 2), i = Math.min(Math.floor(on[place * 2 + 1]), around - 2);
      const down = on[place * 2] - ring, over = on[place * 2 + 1] - i;
      const corner = (ring * around + i) * 3, under = corner + around * 3;
      const first = place * round * 3;
      const between = (of: Float32Array, axis: number): number =>
        (of[corner + axis] * (1 - over) + of[corner + 3 + axis] * over) * (1 - down)
        + (of[under + axis] * (1 - over) + of[under + 3 + axis] * over) * down;
      let moved = 0;
      for (let axis = 0; axis < 3; axis++) moved += (between(points, axis) - between(shape, axis)) ** 2;
      const lift = Math.min(Math.sqrt(moved) * 0.1, OVER.trim);
      for (let axis = 0; axis < 3; axis++) {
        const middle = between(points, axis) + between(facing, axis) * lift;
        for (let k = 0; k < round; k++) edge[first + k * 3 + axis] = middle + roundCord[first + k * 3 + axis];
      }
    }
  };

  return (sit, dt) => {
    const reshaped = cloth.version !== left, moved = legsMoved();
    if (!reshaped && !moved && !falling) return;
    const points = cloth.array as Float32Array;
    if (reshaped) {
      shape.set(points);
      ringMiddles(shape, around, middles);
    } else points.set(shape);
    const was = pushed;
    down.set(0, -1, 0).applyQuaternion(j.hips.getWorldQuaternion(turned).invert());
    facingOut();
    needs.fill(0);
    ways.fill(0);
    for (let ring = WAIST_RINGS; ring < rings; ring++) {
      along.subVectors(middles[Math.min(ring + 1, rings - 1)], middles[ring - 1]).normalize();
      for (const joints of chain) for (const part of [0, 1]) {
        if (!crossingOf(joints[part], joints[part + 1], middles[ring], along, crossing)) continue;
        pushRing(ring, joints[part], joints[part + 1], part ? OVER.knee : OVER.thigh, part ? OVER.shin : OVER.thigh);
      }
    }
    roundOver(sit);
    drape();
    pushed = pushOut(points);
    const plumb = smooth(clamp(sit / OVER.rises, 0, 1)) * smooth(clamp((1 - sit) / OVER.settles, 0, 1));
    if (pushed || plumb > 0) hang(points, plumb);
    if (plumb > 0) evenRound(points, plumb);
    if (pushed || was || plumb > 0) ease(points, OVER.falls * dt);
    pushed ||= plumb > 0 || falling;
    // (its light as it's drawn; sat still, the light it was made with)
    if (pushed || was || reshaped) {
      cloth.needsUpdate = true;
      skirt.geometry.computeVertexNormals();
      seamLit(light, rings, around);
      trimAlong(points);
      trim.needsUpdate = true;
    }
    left = cloth.version;
  };
}

/** The four points round each of a coat's: the ones over and under it and either side (a ring's last point is its first
 *  again; at the waist and at the hem, itself). */
function pointsBeside(rings: number, around: number): Uint16Array {
  const beside = new Uint16Array(rings * around * 4);
  for (let ring = 0; ring < rings; ring++) for (let i = 0; i < around; i++) {
    const round = (at: number): number => ring * around + (at + around - 1) % (around - 1);
    const own = ring * around + i;
    beside.set([Math.max(ring - 1, WAIST_RINGS) * around + i, Math.min(ring + 1, rings - 1) * around + i, round(i - 1),
      round(i + 1)], own * 4);
  }
  return beside;
}

/** Each point of the cords in `trim` from the cord's middle at its place (its last point round is its first again). */
function roundOf(trim: Attribute, { round }: TrimLies): Float32Array {
  const from = Float32Array.from(trim.array as ArrayLike<number>);
  for (let first = 0; first < from.length; first += round * 3) for (let axis = 0; axis < 3; axis++) {
    let middle = 0;
    for (let k = 0; k < round - 1; k++) middle += from[first + k * 3 + axis];
    for (let k = 0; k < round; k++) from[first + k * 3 + axis] -= middle / (round - 1);
  }
  return from;
}

/** The middle of each ring of `around` points, its last point the first again. */
function ringMiddles(points: Float32Array, around: number, middles: Vec3[]): void {
  for (const [ring, middle] of middles.entries()) {
    middle.set(0, 0, 0);
    for (let i = 0; i < around - 1; i++) {
      const at = (ring * around + i) * 3;
      middle.x += points[at]; middle.y += points[at + 1]; middle.z += points[at + 2];
    }
    middle.multiplyScalar(1 / (around - 1));
  }
}

/** Where `from` to `to` crosses the plane through `middle` square to `along`, from `middle` (in `at`); false if it doesn't. */
function crossingOf(from: Vec3, to: Vec3, middle: Vec3, along: Vec3, at: Vec3): boolean {
  const before = at.subVectors(from, middle).dot(along), after = at.subVectors(to, middle).dot(along);
  if (before * after > 0 || before === after) return false;
  at.copy(from).lerp(to, before / (before - after)).sub(middle);
  return true;
}

/** The light evened over the seam each ring closes on: its first and last points are one. */
function seamLit(light: Attribute, rings: number, around: number): void {
  const one = new Vec3(), other = new Vec3();
  for (let ring = 0; ring < rings; ring++) {
    const first = ring * around, last = first + around - 1;
    one.fromBufferAttribute(light, first).add(other.fromBufferAttribute(light, last)).normalize();
    light.setXYZ(first, one.x, one.y, one.z);
    light.setXYZ(last, one.x, one.y, one.z);
  }
}
