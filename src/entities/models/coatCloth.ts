// A long coat as cloth, from the waist down (Brother Hollis's as he walks, sits and rises). It was one of two shapes,
// hanging and sat, blended by how far down he is and pushed off his legs by rules, and whatever the rules it moved as a
// board: its hem's corner stood out as he rose, a ball stood round his knee, its front's cord broke at each fold. Here
// it's a grid of points with weight, held at his waist, kept to its cut's lengths and outside his legs and his chair's
// seat (position-based dynamics on the main thread, a step or two a frame). What's simulated is the plain cloth, every
// second point each way; the coat's folds and its hem's cut are laid back over it as it's drawn. Sat, it settles into
// the shape it's cut to there, and then costs nothing till he moves.
import { Mat4, Vec3, type Attribute, type Mesh, type Node } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, lerp, smooth } from '../../util';
import { Cords, Drawn, seamLit, type CoatShape, type TrimLies } from './coatDrawn';
import type { SatOn } from './person/worn';
import type { Joints } from './rig';

/** How the cloth moves. Lengths in m, times in s.
 *  - `follows`: how fast its motion comes to its wearer's own (a second): what the air and the cloth itself take of it.
 *  - `flares`: how hard it's drawn to the shape it's cut to as it hangs (a second squared), or its folds fall in.
 *  - `squeeze`, `shear`, `bend`: of the whole, how much of its lengths it keeps pushed together, slanted and folded: it
 *    never stretches, but creases as wool does.
 *  - `rubs`: how much of its slide along what it lies on is lost a step.
 *  - `settles`: how far down he is (0 to 1) when it starts to settle into the shape it's cut to sat, and `sinks`, how
 *    much of the way a sixtieth of a second takes it there, at the most.
 *  - `turns`: how many times a step its lengths and what it lies on are gone over.
 *  - `fastest`: how fast it goes past him at the most (m/s): in the short frame after a long one, the whole of what the
 *    long one left to put right went at once, his hem out at 3.4. */
const CLOTH = tunable('coatCloth', {
  follows: 3.5, flares: 14, squeeze: 0.3, shear: 0.35, bend: 0.12, rubs: 0.25, settles: 0.72, sinks: 0.35, turns: 8,
  fastest: 2.4,
});
/** What it's kept outside of: each part's half thickness with a finger's room (his boot's turned top is 8 cm round its
 *  bone; his seat and the top of his thigh as he stands, `hips` and `thigh` as he sits on them). Standing, his hips'
 *  joints are 11 cm aside and his coat, cut from measurements, is 15 cm wide there: a seat 12.5 cm round them held the
 *  cloth out to 23, and it stood round his hips as a balloon under a narrow jacket. */
const BODY = tunable('coatClothBody', {
  hips: 0.1, seat: 0.04, thigh: 0.088, thighUp: 0.045, full: 0.3, knee: 0.08, shin: 0.092, ankle: 0.07, toe: 0.05,
});
/** His chair's seat, a box in the chair's frame: its middle's `z`, half its width and depth, its top and the foot of
 *  its apron (solid to the floor, it held his coat ahead of his calves as they went in under it). It puts the cloth out
 *  once a step, no faster than `pushes` (m/s): he walks round to it with his hem in it, and put out at every turn of a
 *  step, the hem flew at 7 m/s. */
const SEAT = tunable('coatClothSeat', {
  z: -0.04, wide: 0.245, deep: 0.235, top: 0.462, foot: 0.33, near: 1.2, pushes: 1.5,
});
/** how thick a boot is round its bone where the drawn cloth is last put out of it (m): its turned top and a hair */
const DRAWN = tunable('coatClothDrawn', { boot: 0.0845 });
const GRAVITY = 9.8;
/** the longest step the cloth takes (s), and the most of them a frame */
const STEP = { long: 1 / 58, most: 5 };
/** farther than this in a frame (m), he was put somewhere: it's laid afresh */
const JUMPED = 0.6;
/** slower than this (m/s) for so many frames, what it hangs from still (his legs to `moved`, his waist to `breath`, as
 *  he breathes sat reading; m), it's left as it lies */
const STILL = { speed: 0.012, moved: 1e-4, breath: 1.5e-3, frames: 12 };
/** of the grid's rows, the ones his jacket holds, how much of the way back to its place each next one is held, and how
 *  much each goes with his back as it bends, the rest with his hips. (Held by his hips alone, its top stood still as he
 *  leant over, and his jacket's edge came out over it at the back as a shell's.) */
const HELD_ROWS = 1;
const HELD_BELOW = [0.4, 0.15, 0.05];
const BENDS = [1, 0.75, 0.4, 0.12];

/** `skirt`, of `rings` rings of `around` points (both odd), moved as cloth on `j`, and its cords `hem` with it. Call
 *  what it returns once he's posed, with how far down he is (0 on his feet to 1 sat), the frame's time (s) and the
 *  chair he sits on, if one's by him. */
export function coatCloth(j: Joints, skirt: Mesh, hem: Mesh, lies: TrimLies, sat: CoatShape, hanging: CoatShape,
  rings: number, around: number): (sit: number, dt: number, chair: Node | null) => void {
  const drawn = skirt.geometry.attributes.position as Attribute;
  if (drawn.count !== rings * around) {
    throw new Error(`a coat of ${rings} rings of ${around} has ${drawn.count} points`);
  }
  const rows = (rings + 1) / 2, columns = (around - 1) / 2, count = rows * columns;
  const satAt = everySecond(sat.plain, rings, around), hangingAt = everySecond(hanging.plain, rings, around);
  const links = linksOf(rows, columns, satAt, hangingAt);
  const over = new Drawn(rings, around);
  const satFolds = over.foldsOf(sat, satAt), hangingFolds = over.foldsOf(hanging, hangingAt);
  const cords = new Cords(hem, lies, over, sat.cut);

  /** each point where it is, where it was a step ago and its speed (world) */
  const at = new Float32Array(count * 3), before = new Float32Array(count * 3), speed = new Float32Array(count * 3);
  /** where its cut would have it, this frame, the last and at the step between them */
  const cutNow = new Float32Array(count * 3), cutWas = new Float32Array(count * 3), cut = new Float32Array(count * 3);
  /** each point's way down the cloth from the waist (m), which it's never farther from it than */
  const reach = new Float32Array(count);
  const touching = new Uint8Array(count);
  const local = new Float32Array(count * 3);
  let satNow = 1;
  const limbs = limbsOf(j, () => satNow);
  const hipsAt = new Vec3(), hipsWas = new Vec3(Infinity, 0, 0), carried = new Vec3(), point = new Vec3();
  const toHips = new Mat4(), toChair = new Mat4();
  let resting = 0, sitWas = -1;
  const toBack = new Mat4(), bent = new Vec3();

  /** where his waist and the coat's cut would have each point now */
  const place = (up: number): void => {
    const world = j.hips.matrixWorld;
    // (his back's place from his hips' as it stands straight: only its joint's offset, as neither is turned)
    const { x, y, z } = j.spine.position;
    toBack.makeTranslation(-x, -y, -z).premultiply(j.spine.matrixWorld);
    for (let i = 0; i < count * 3; i += 3) {
      point.set(lerp(satAt[i], hangingAt[i], up), lerp(satAt[i + 1], hangingAt[i + 1], up),
        lerp(satAt[i + 2], hangingAt[i + 2], up));
      const bends = BENDS[Math.floor(i / 3 / columns)] ?? 0;
      if (bends > 0) bent.copy(point).applyMatrix4(toBack);
      point.applyMatrix4(world);
      if (bends > 0) point.lerp(bent, bends);
      cutNow[i] = point.x; cutNow[i + 1] = point.y; cutNow[i + 2] = point.z;
    }
    links.measure(up);
    for (let i = 0; i < count; i++) {
      reach[i] = i < columns ? 0 : reach[i - columns] + links.length[i - columns] * 1.01;
    }
  };

  /** each point off along its speed, `h` seconds */
  const fall = (h: number, up: number): void => {
    const follows = 1 - Math.exp(-CLOTH.follows * h), drop = GRAVITY * h;
    const flares = CLOTH.flares * h * smooth(clamp(up * 2 - 1, 0, 1));
    before.set(at);
    for (let i = HELD_ROWS * columns * 3; i < at.length; i += 3) {
      speed[i] += (carried.x - speed[i]) * follows + (cut[i] - at[i]) * flares;
      speed[i + 1] += (carried.y - speed[i + 1]) * follows - drop;
      speed[i + 2] += (carried.z - speed[i + 2]) * follows + (cut[i + 2] - at[i + 2]) * flares;
      at[i] += speed[i] * h; at[i + 1] += speed[i + 1] * h; at[i + 2] += speed[i + 2] * h;
    }
    for (let i = 0; i < HELD_ROWS * columns * 3; i++) at[i] = cut[i];
  };
  /** the rows under his waist part of the way to their place */
  const holdBelow = (): void => {
    for (const [row, share] of HELD_BELOW.entries()) {
      const from = (HELD_ROWS + row) * columns * 3;
      for (let i = from; i < from + columns * 3; i++) at[i] += (cut[i] - at[i]) * share;
    }
  };
  /** no point farther from the waist over it than the cloth between them is long */
  const reachBack = (): void => {
    const waist = (HELD_ROWS - 1) * columns;
    for (let i = HELD_ROWS * columns; i < count; i++) {
      const from = (waist + i % columns) * 3, to = i * 3, most = reach[i] - reach[waist + i % columns];
      const x = at[to] - at[from], y = at[to + 1] - at[from + 1], z = at[to + 2] - at[from + 2];
      const far = Math.sqrt(x * x + y * y + z * z);
      if (far <= most) continue;
      const share = most / far;
      at[to] = at[from] + x * share; at[to + 1] = at[from + 1] + y * share; at[to + 2] = at[from + 2] + z * share;
    }
  };
  /** no point farther past him in a step of `h` s than the cloth goes */
  const slowed = (h: number): void => {
    const most = CLOTH.fastest * h, { x: hisX, y: hisY, z: hisZ } = carried;
    for (let i = HELD_ROWS * columns * 3; i < at.length; i += 3) {
      const x = at[i] - before[i] - hisX * h, y = at[i + 1] - before[i + 1] - hisY * h;
      const z = at[i + 2] - before[i + 2] - hisZ * h, far = x * x + y * y + z * z;
      if (far <= most * most) continue;
      const back = 1 - most / Math.sqrt(far);
      at[i] -= x * back; at[i + 1] -= y * back; at[i + 2] -= z * back;
    }
  };
  /** out of the seat of `chair`, by the nearest of its top, its foot, its front and its sides, by `most` at the most */
  const offSeat = (chair: Node, most: number): void => {
    for (let i = HELD_ROWS * columns * 3; i < at.length; i += 3) {
      if (at[i + 1] > hipsAt.y) continue;
      point.set(at[i], at[i + 1], at[i + 2]).applyMatrix4(toChair);
      const up = SEAT.top - point.y, ahead = SEAT.z + SEAT.deep - point.z, side = SEAT.wide - Math.abs(point.x);
      const under = point.y - SEAT.foot;
      if (up <= 0 || under <= 0 || ahead <= 0 || side <= 0 || ahead > SEAT.deep * 2) continue;
      if (under < Math.min(up, ahead, side)) point.y -= Math.min(under, most);
      else if (up <= ahead && up <= side) point.y += Math.min(up, most);
      else if (ahead <= side) point.z += Math.min(ahead, most);
      else point.x += Math.sign(point.x) * Math.min(side, most);
      point.applyMatrix4(chair.matrixWorld);
      at[i] = point.x; at[i + 1] = point.y; at[i + 2] = point.z;
      touching[i / 3] = 1;
    }
  };
  /** the cloth on by `h` seconds, the frame `share` over */
  const step = (h: number, share: number, sit: number, up: number, chair: Node | null): void => {
    for (let i = 0; i < cut.length; i++) cut[i] = cutWas[i] + (cutNow[i] - cutWas[i]) * share;
    for (const limb of limbs) limb.between(share);
    // (sat, it's only drawn into its cut, from where it lies and before it's kept off him: put there whole each frame,
    // a shin gone back past it as his chair was drawn in pushed it out ahead, his boot 6 cm out behind)
    if (sit < 1) fall(h, up);
    else {
      before.set(at);
      for (let i = 0; i < HELD_ROWS * columns * 3; i++) at[i] = cut[i];
    }
    const settling = smooth(clamp((sit - CLOTH.settles) / (1 - CLOTH.settles), 0, 1));
    const sinks = 1 - (1 - CLOTH.sinks * settling * settling) ** (h * 60);
    if (sinks > 0) for (let i = 0; i < at.length; i++) at[i] += (cut[i] - at[i]) * sinks;
    touching.fill(0);
    if (chair) offSeat(chair, SEAT.pushes * h);
    for (let turn = 0; turn < CLOTH.turns; turn++) {
      links.keep(at, HELD_ROWS * columns);
      holdBelow();
      reachBack();
      for (const limb of limbs) limb.clear(at, HELD_ROWS * columns, touching);
    }
    slowed(h);
    for (const limb of limbs) limb.clear(at, HELD_ROWS * columns, touching);
    for (let i = HELD_ROWS * columns * 3; i < at.length; i += 3) {
      const keeps = touching[i / 3] ? 1 - CLOTH.rubs : 1;
      speed[i] = carried.x + ((at[i] - before[i]) / h - carried.x) * keeps;
      speed[i + 1] = carried.y + ((at[i + 1] - before[i + 1]) / h - carried.y) * keeps;
      speed[i + 2] = carried.z + ((at[i + 2] - before[i + 2]) / h - carried.z) * keeps;
    }
  };
  /** whether it can be left as it lies: nothing it hangs on has moved, and it has come to rest */
  const atRest = (sit: number, moved: boolean): boolean => {
    let fastest = 0;
    for (let i = HELD_ROWS * columns * 3; i < speed.length; i++) fastest = Math.max(fastest, Math.abs(speed[i]));
    resting = moved || sit !== sitWas || fastest > STILL.speed ? 0 : resting + 1;
    sitWas = sit;
    return resting > STILL.frames;
  };

  return (sit, dt, chair) => {
    satNow = clamp(sit, 0, 1);
    j.root.updateWorldMatrix(true, true);
    hipsAt.setFromMatrixPosition(j.hips.matrixWorld);
    const up = 1 - smooth(clamp(sit, 0, 1));
    place(up);
    let moved = false;
    for (const limb of limbs) moved = limb.follow() || moved;
    for (let i = 0; i < columns * 3 && !moved; i++) moved = Math.abs(cutNow[i] - cutWas[i]) > STILL.breath;
    if (atRest(sit, moved)) return;
    const near = chair && nearBy(chair, hipsAt) ? chair : null;
    if (near) toChair.copy(near.matrixWorld).invert();
    if (hipsAt.distanceTo(hipsWas) > JUMPED) {
      at.set(cutNow);
      cutWas.set(cutNow);
      speed.fill(0);
      carried.set(0, 0, 0);
      for (const limb of limbs) limb.start();
    } else if (dt > 0) carried.subVectors(hipsAt, hipsWas).multiplyScalar(1 / dt);
    hipsWas.copy(hipsAt);
    const steps = Math.min(Math.ceil(dt / STEP.long), STEP.most);
    for (let n = 1; n <= steps; n++) step(Math.min(dt / steps, STEP.long), n / steps, sit, up, near);
    cutWas.set(cutNow);
    for (const limb of limbs) limb.done();

    // (as it's drawn: in his hips' frame, its folds over it, out of his boots, lit as it lies, its cords along it)
    toHips.copy(j.hips.matrixWorld).invert();
    for (let i = 0; i < at.length; i += 3) {
      point.set(at[i], at[i + 1], at[i + 2]).applyMatrix4(toHips);
      local[i] = point.x; local[i + 1] = point.y; local[i + 2] = point.z;
    }
    const points = drawn.array as Float32Array;
    over.lay(local, points, satFolds, hangingFolds, up);
    for (const limb of limbs) limb.clearDrawn(points, HELD_ROWS * 2 * around, toHips);
    drawn.needsUpdate = true;
    skirt.geometry.computeVertexNormals();
    seamLit(skirt.geometry.attributes.normal as Attribute, rings, around);
    cords.lay(points);
  };
}

/** The seat of `chair` where it is now, or none where it's no stride from `at`: what a coat of his own body lies on. */
export function seatOf(chair: Node | null, at: Vec3): SatOn | null {
  if (!chair || !nearBy(chair, at)) return null;
  const middle = new Vec3(0, SEAT.top, SEAT.z).applyMatrix4(chair.matrixWorld);
  const ahead = new Vec3(0, 0, 1).transformDirection(chair.matrixWorld);
  return [middle.x, middle.y, middle.z, Math.atan2(ahead.x, ahead.z), SEAT.wide, SEAT.deep];
}

/** Whether `chair` stands within a stride of `at`. */
function nearBy(chair: Node, at: Vec3): boolean {
  chair.updateWorldMatrix(true, false);
  const { elements } = chair.matrixWorld;
  return Math.hypot(elements[12] - at.x, elements[14] - at.z) < SEAT.near;
}

/** Every second ring's every second point of `points`, the last of a ring (its first again) left out. */
function everySecond(points: Float32Array, rings: number, around: number): Float32Array {
  const kept: number[] = [];
  for (let ring = 0; ring < rings; ring += 2) for (let i = 0; i < around - 1; i += 2) {
    const from = (ring * around + i) * 3;
    kept.push(points[from], points[from + 1], points[from + 2]);
  }
  return Float32Array.from(kept);
}

/** What holds the grid's points to each other. */
interface Links {
  /** each link's length now (the first of them each point's to the one under it, in the points' order) */
  length: Float32Array;
  /** the lengths `up` of the way from sat to hanging */
  measure(up: number): void;
  /** each pair of `at` brought to its length, those before `held` never moved */
  keep(at: Float32Array, held: number): void;
}

/** The links of a grid of `rows` rings of `columns` points: down, round, across and over each fold. Its cut sat is
 *  longer than it is hanging, over his lap, so each has two lengths. */
function linksOf(rows: number, columns: number, sat: Float32Array, hanging: Float32Array): Links {
  const pairs: number[] = [], kinds: number[] = [];
  const pointAt = (row: number, column: number): number => row * columns + (column + columns) % columns;
  const link = (one: number, other: number, kind: number): void => { pairs.push(one, other); kinds.push(kind); };
  const overGrid = (last: number, each: (row: number, column: number) => void): void => {
    for (let row = 0; row < last; row++) for (let column = 0; column < columns; column++) each(row, column);
  };
  overGrid(rows - 1, (row, column) => link(pointAt(row, column), pointAt(row + 1, column), 0));
  overGrid(rows, (row, column) => link(pointAt(row, column), pointAt(row, column + 1), 0));
  overGrid(rows - 1, (row, column) => {
    link(pointAt(row, column), pointAt(row + 1, column + 1), 1);
    link(pointAt(row, column + 1), pointAt(row + 1, column), 1);
  });
  overGrid(rows - 2, (row, column) => link(pointAt(row, column), pointAt(row + 2, column), 2));
  overGrid(rows, (row, column) => link(pointAt(row, column), pointAt(row, column + 2), 2));
  const from = Uint16Array.from(pairs), kind = Uint8Array.from(kinds);
  const lengthIn = (points: Float32Array): Float32Array => Float32Array.from(kind, (_, k) => {
    const one = from[k * 2] * 3, other = from[k * 2 + 1] * 3;
    const apart = (axis: number) => points[one + axis] - points[other + axis];
    return Math.hypot(apart(0), apart(1), apart(2));
  });
  const satLength = lengthIn(sat), hangingLength = lengthIn(hanging), length = new Float32Array(kind.length);
  return {
    length,
    measure(up) {
      for (let k = 0; k < length.length; k++) length[k] = satLength[k] + (hangingLength[k] - satLength[k]) * up;
    },
    keep(at, held) {
      const stretched = [1, CLOTH.shear, CLOTH.bend];
      const squeezed = [CLOTH.squeeze, CLOTH.shear * CLOTH.squeeze, CLOTH.bend];
      for (let k = 0; k < length.length; k++) {
        const one = from[k * 2], other = from[k * 2 + 1];
        const free = (one < held ? 0 : 1) + (other < held ? 0 : 1);
        if (!free) continue;
        const a = one * 3, b = other * 3;
        const x = at[b] - at[a], y = at[b + 1] - at[a + 1], z = at[b + 2] - at[a + 2];
        const long = Math.sqrt(x * x + y * y + z * z) || 1e-6, off = long - length[k];
        const by = off / long / free * (off > 0 ? stretched : squeezed)[kind[k]];
        if (one >= held) { at[a] += x * by; at[a + 1] += y * by; at[a + 2] += z * by; }
        if (other >= held) { at[b] -= x * by; at[b + 1] -= y * by; at[b + 2] -= z * by; }
      }
    },
  };
}

/** A part of him the cloth lies on: a capsule from one place on him to another. */
class Limb {
  private readonly from = new Vec3();
  private readonly to = new Vec3();
  private readonly fromWas = new Vec3();
  private readonly toWas = new Vec3();
  private readonly base = new Vec3();
  private readonly way = new Vec3();

  constructor(private readonly ends: readonly [Node, Node], private readonly tip: Vec3 | null,
    private readonly thick: () => readonly [number, number],
    private readonly boot: (() => readonly [number, number]) | null) {}

  /** where it is now; whether it moved */
  follow(): boolean {
    this.from.setFromMatrixPosition(this.ends[0].matrixWorld);
    if (this.tip) this.to.copy(this.tip).applyMatrix4(this.ends[1].matrixWorld);
    else this.to.setFromMatrixPosition(this.ends[1].matrixWorld);
    return this.from.distanceTo(this.fromWas) > STILL.moved || this.to.distanceTo(this.toWas) > STILL.moved;
  }
  /** as if it had stood here the last frame */
  start(): void { this.done(); }
  done(): void { this.fromWas.copy(this.from); this.toWas.copy(this.to); }
  /** where it is `share` of the way through the frame */
  between(share: number): void {
    this.base.copy(this.fromWas).lerp(this.from, share);
    this.way.copy(this.toWas).lerp(this.to, share).sub(this.base);
  }
  /** `at`'s points from `first` on out of it, straight out from its bone; which touched it in `touching` */
  clear(at: Float32Array, first: number, touching: Uint8Array): void {
    this.out(at, first, this.thick(), touching);
  }
  /** the drawn cloth's `points` out of the boot itself (`toHips` from the world to their frame) */
  clearDrawn(points: Float32Array, first: number, toHips: Mat4): void {
    if (!this.boot) return;
    this.base.copy(this.from).applyMatrix4(toHips);
    this.way.copy(this.to).applyMatrix4(toHips).sub(this.base);
    this.out(points, first, this.boot(), null);
  }
  private out(
    at: Float32Array, first: number, [top, foot]: readonly [number, number], touching: Uint8Array | null,
  ): void {
    const { x: fx, y: fy, z: fz } = this.base, { x: wx, y: wy, z: wz } = this.way;
    const long = wx * wx + wy * wy + wz * wz || 1e-9, widest = Math.max(top, foot);
    for (let i = first * 3; i < at.length; i += 3) {
      const px = at[i] - fx, py = at[i + 1] - fy, pz = at[i + 2] - fz;
      const share = Math.min(1, Math.max(0, (px * wx + py * wy + pz * wz) / long));
      const x = px - wx * share, y = py - wy * share, z = pz - wz * share, off = x * x + y * y + z * z;
      if (off >= widest * widest || off < 1e-10) continue;
      const thick = top + (foot - top) * share, far = Math.sqrt(off);
      if (far >= thick) continue;
      const by = thick / far - 1;
      at[i] += x * by; at[i + 1] += y * by; at[i + 2] += z * by;
      if (touching) touching[i / 3] = 1;
    }
  }
}

/** His hips, and each leg's thigh, shin and shoe. `sit`: how far down he is. */
function limbsOf(j: Joints, sit: () => number): Limb[] {
  const hips = (): number => lerp(BODY.seat, BODY.hips, sit());
  // (full till his hands have let go of his thighs: they lie on this cloth, and it sank from under them as he rose)
  const thighTop = (): number => lerp(BODY.thighUp, BODY.thigh, Math.min(1, sit() / BODY.full));
  const toe = new Vec3(0, -0.05, 0.13);
  const leg = (thigh: Node, knee: Node, ankle: Node): Limb[] => [
    new Limb([thigh, knee], null, () => [thighTop(), BODY.knee], null),
    new Limb([knee, ankle], null, () => [BODY.knee, BODY.shin], () => [DRAWN.boot, DRAWN.boot]),
    new Limb([ankle, ankle], toe, () => [BODY.ankle, BODY.toe], null),
  ];
  return [new Limb([j.thighL, j.thighR], null, () => [hips(), hips()], null),
    ...leg(j.thighL, j.kneeL, j.ankleL), ...leg(j.thighR, j.kneeR, j.ankleR)];
}
