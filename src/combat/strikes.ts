// Where a shot strikes a foe: its body as it's drawn, met along the shot's step (its rigid meshes and its skinned
// limbs, fx/stuckArrows.ts `castSolid`). Struck only within its circle and under its height, an arrow aimed at a boss's
// arms or crown flew on through it, and one aimed past a small foe's shoulder at the boss behind struck the small foe
// it went by. (A column within its circle as well struck imps where nothing of them is drawn.) What it met tells a
// headshot from a body's hit (`Struck`, `onHead`).
import { Hit, Node, Raycaster, Vec3 } from '../engine/api/index.ts';
import type { Enemy } from '../entities/enemy';
import type { HullHit } from '../entities/models/hulls';
import { limbHeights } from '../entities/models/limbHeights';
import { BODIES_MET, castSolid } from '../fx/stuckArrows';

const ray = new Raycaster(), _dir = new Vec3();

/** What a shot met of a body, filled in by `strikesBody` as it finds where: whether it was the head, and which part of
 *  it, with the side of a limb (1 its left, -1 its right, 0 neither). */
export interface Struck { head: boolean; part?: 'body' | 'arm' | 'leg'; side?: number }

/** a chest struck this far out to a shoulder (a share of the way to its joint) is struck in the shoulder */
const SHOULDER_FROM = 0.6;
/** what hangs from the hips struck this far down the thigh (a share of it) is struck in the leg under it */
const LEG_FROM = 0.15;
const _hitAt = new Vec3(), _left = new Vec3(), _right = new Vec3(), _knee = new Vec3();

/** How far across from its right joint (-1) to its left (1) `_hitAt` lies, the two read into `_right` and `_left`. */
function acrossOf(left: Node, right: Node): number {
  left.getWorldPosition(_left);
  right.getWorldPosition(_right);
  const x = _left.x - _right.x, y = _left.y - _right.y, z = _left.z - _right.z;
  const along = (_hitAt.x - _right.x) * x + (_hitAt.y - _right.y) * y + (_hitAt.z - _right.z) * z;
  return along / Math.max(1e-6, x * x + y * y + z * z) * 2 - 1;
}

/**
 * The limb of `e`'s body a shot met: the arm's or the leg's joint `hit` rides, a shoulder struck on the chest, or a
 * leg struck through what hangs over it from the hips (a husk's rags, a brute's belt: aimed at its thigh, every arrow
 * met those and none a leg). Placed by the shot's own line, `a` on by `_dir`: the hit of a thick one may be 5 cm to
 * a side, a third of the way in from a husk's shoulder.
 */
function limbOf(e: Enemy, hit: Hit, a: Vec3, struck: Struck): void {
  const j = e.model.joints;
  if (!j || struck.head) return;
  const limb = (part: 'arm' | 'leg', side: number): void => { struck.part = part; struck.side = side; };
  for (let o: Node | null = (hit as Partial<HullHit>).joint ?? hit.object; o && o !== e.obj; o = o.parent) {
    if (o === j.shoulderL || o === j.shoulderR) return limb('arm', o === j.shoulderL ? 1 : -1);
    if (o === j.thighL || o === j.thighR) return limb('leg', o === j.thighL ? 1 : -1);
    if (o !== j.chest && o !== j.spine && o !== j.hips) continue;
    _hitAt.copy(a).addScaledVector(_dir, hit.distance);
    if (o === j.hips) {
      const side = acrossOf(j.thighL, j.thighR) > 0 ? 1 : -1, top = side > 0 ? _left : _right;
      const down = top.y - (side > 0 ? j.kneeL : j.kneeR).getWorldPosition(_knee).y;
      if (_hitAt.y < top.y - LEG_FROM * down) limb('leg', side);
    } else if (o === j.chest) {
      const across = acrossOf(j.shoulderL, j.shoulderR), joint = across > 0 ? _left : _right;
      if (Math.abs(across) >= SHOULDER_FROM && _hitAt.y > joint.y - 0.25 * _left.distanceTo(_right)) limb('arm', across > 0 ? 1 : -1);
    }
    return;
  }
}

/** a body met as a column is struck in a shoulder from so far under its joint (a share of its height) up to its head, and
 *  this far to a side (a share of its radius) */
const COLUMN = { under: 0.12, aside: 0.5 };

/** The limb of a two-legged body met as a column (one of a crowd's far ones, any on a server), by where on it the shot
 *  came in: `up` it (a share of its height), `x` and `z` off its middle. */
function limbOfColumn(e: Enemy, up: number, x: number, z: number, struck: Struck): void {
  const limbs = struck.head ? null : limbHeights(e.model);
  if (!limbs) return;
  // (its left is +x of a foe facing +z)
  const across = (x * Math.cos(e.facing) - z * Math.sin(e.facing)) / e.radius, side = across > 0 ? 1 : -1;
  if (up < limbs[0]) { struck.part = 'leg'; struck.side = side; }
  else if (up > limbs[1] - COLUMN.under && Math.abs(across) > COLUMN.aside) { struck.part = 'arm'; struck.side = side; }
}

/**
 * Whether `hit`, met on `e`'s body, is on its head: what it met rides the model's head joint (its skull and all on
 * it, a horn, a hood, a cap, a jaw), a rigid mesh under that joint or a skinned one's triangle that joint moves the
 * most. Read off the part, not the height: the Brute's, the Mossback's and the Hulks' heads hang low and forward
 * between their shoulders, under a hump or horns that a share of the height would have taken for one.
 */
export function onHead(e: Enemy, hit: Hit): boolean {
  if (!e.hasRig) return hit.point.y >= e.worldY + e.height * 0.72;
  const head = e.model.joints?.head ?? e.model.head;
  if (!head) return false;
  for (let o: Node | null = (hit as Partial<HullHit>).joint ?? hit.object; o && o !== e.obj; o = o.parent) {
    if (o === head) return true;
  }
  return false;
}

/** Where along the step from (ax, az) by (dx, dz) it first comes within `r` of (cx, cz): 0..1, or -1 if it doesn't. */
export function entry(ax: number, az: number, dx: number, dz: number, cx: number, cz: number, r: number): number {
  const fx = ax - cx, fz = az - cz, a = dx * dx + dz * dz, b = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - r * r;
  if (c <= 0) return 0;
  if (a < 1e-9) return -1;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : -1;
}

/** Where a shot that can hit short foes passes through one's circle, in addition to its drawn body.
 *  A ducking foe can only be struck on the part of its body still above ground. */
export function projectileCircle(e: Enemy, from: Vec3, to: Vec3, radius: number, swept: boolean): number {
  if (e.ducked > 0) return -1;
  const r = e.radius + radius;
  if (!swept) return (to.x - e.pos.x) ** 2 + (to.z - e.pos.z) ** 2 < r * r ? 1 : -1;
  return entry(from.x, from.z, to.x - from.x, to.z - from.z, e.pos.x, e.pos.z, r);
}

/**
 * Where along the step from `a` to `b` (0..1) a shot first meets `e`'s body, its meshes as drawn, or -1 if it doesn't.
 * They're met only when the step comes within the body's reach (`Enemy.reach`). The shot is `around` (m) thick, its own
 * size up to `BODY_THICK`: its middle's line and four more that far off it, across and up, the nearest hit taken
 * (a line alone went between a husk's ribs and arm 12 cm off its middle, and a chest shot took nothing, on main too:
 * `lab shots --close`). A ducked foe is met within `around` of what's left of it. `struck` is told what it met: its
 * head or not (a ducked foe's cap is no head).
 */
export function strikesBody(e: Enemy, a: Vec3, b: Vec3, around = 0, struck?: Struck): number {
  if (struck) { struck.head = false; struck.part = 'body'; struck.side = 0; }
  const top = e.duckedTop;
  if (top !== null) return strikesDucked(e, top, a, b, around);
  const dx = b.x - a.x, dz = b.z - a.z, base = e.worldY;
  if (Math.min(a.y, b.y) > base + Math.max(e.height, e.reach.top) || Math.max(a.y, b.y) < base) return -1;
  if (!e.hasRig || !BODIES_MET) {
    const r = e.radius + Math.min(around, BODY_THICK);
    const fx = a.x - e.pos.x, fz = a.z - e.pos.z;
    const qa = dx * dx + dz * dz, qb = 2 * (fx * dx + fz * dz), qc = fx * fx + fz * fz - r * r;
    let tx0 = 0, tx1 = 1;
    if (qa < 1e-9) {
      if (qc > 0) return -1;
    } else {
      const disc = qb * qb - 4 * qa * qc;
      if (disc < 0) return -1;
      const sq = Math.sqrt(disc);
      tx0 = Math.max(0, (-qb - sq) / (2 * qa));
      tx1 = Math.min(1, (-qb + sq) / (2 * qa));
      if (tx0 > tx1) return -1;
    }
    // (a body with nothing drawn is a column as tall as its shape reaches: cut at its height by the data, the Colossus's
    // and Thornheart's heads stood 1 m over it, and every arrow at them flew on through)
    const tall = BODIES_MET ? e.height : Math.max(e.height, e.reach.top);
    const dy = b.y - a.y, yTop = base + tall;
    let ty0 = 0, ty1 = 1;
    if (Math.abs(dy) < 1e-9) {
      if (a.y < base || a.y > yTop) return -1;
    } else {
      const tA = (base - a.y) / dy, tB = (yTop - a.y) / dy;
      ty0 = Math.max(0, Math.min(tA, tB));
      ty1 = Math.min(1, Math.max(tA, tB));
      if (ty0 > ty1) return -1;
    }
    const tEnter = Math.max(tx0, ty0);
    if (tEnter > Math.min(tx1, ty1)) return -1;
    const hitY = a.y + dy * tEnter;
    if (struck) {
      struck.head = hitY >= base + tall * 0.72;
      limbOfColumn(e, (hitY - base) / e.height, fx + dx * tEnter, fz + dz * tEnter, struck);
    }
    return tEnter;
  }
  if (entry(a.x, a.z, dx, dz, e.pos.x, e.pos.z, Math.max(e.radius, e.reach.out)) < 0) return -1;
  const length = a.distanceTo(b);
  if (length < 1e-6) return -1;
  _dir.subVectors(b, a).divideScalar(length);
  const hit = around > 0 ? thickHit(e, a, length, Math.min(around, BODY_THICK)) : castAlong(e, a, length);
  if (!hit) return -1;
  if (struck) { struck.head = onHead(e, hit); limbOf(e, hit, a, struck); }
  return hit.distance / length;
}

/** how thick a shot is against a body at the most (m, either side of its line): an arrow and its fletching. At its
 *  whole `around` (11 cm) it struck an imp packed against a boss that its line passed by (`lab shots`). */
export const BODY_THICK = 0.05;

/** The body met first along `_dir` from `a` for `length` m, or null. */
function castAlong(e: Enemy, a: Vec3, length: number): Hit | null {
  ray.set(a, _dir);
  ray.far = length;
  return castSolid(e.obj, ray);
}

/** The body met first by a shot `around` m thick along `_dir` from `a`: its middle's line, then lines that far off it
 *  across (level) and up, the nearest hit of them. */
function thickHit(e: Enemy, a: Vec3, length: number, around: number): Hit | null {
  let best = castAlong(e, a, length);
  _across.set(-_dir.z, 0, _dir.x);
  if (_across.lengthSq() < 1e-9) _across.set(1, 0, 0);
  _across.normalize();
  _up.crossVectors(_across, _dir).normalize();
  for (const [way, sign] of OFFSETS) {
    _off.copy(way === 0 ? _across : _up).multiplyScalar(sign * around).add(a);
    const hit = castAlong(e, _off, length);
    if (hit && (!best || hit.distance < best.distance)) best = hit;
  }
  return best;
}
/** the four lines off a thick shot's middle: across either way, up and down */
const OFFSETS: [number, number][] = [[0, 1], [0, -1], [1, 1], [1, -1]];
const _across = new Vec3(), _up = new Vec3(), _off = new Vec3();

/**
 * Where along its point's step a shot with its point `point` m ahead of its middle meets `e`'s body (0..1, as
 * `strikesBody`), the middle going from `from` to `to` this frame: cast from the middle, not the point's last place,
 * and read back as a share of the point's own step (0 where the body is met behind where the point was). Cast from
 * the point's last place alone, a body whose face lay within half an arrow ahead of the bow, or across the line
 * between two frames' points, was met from inside it, where a ray finds no face: an arrow at a husk 0.75 to 1.15 m
 * off, and at 2.25 m, flew through it, on main too (`lab shots --close`).
 */
export function strikesWithPoint(e: Enemy, from: Vec3, to: Vec3, point: number, around = 0,
  struck?: Struck): number {
  const step = from.distanceTo(to);
  if (step < 1e-6) return -1;
  _tip.subVectors(to, from).setLength(point).add(to);
  const share = strikesBody(e, from, _tip, around, struck);
  if (share < 0) return -1;
  return Math.max(0, (share * from.distanceTo(_tip) - point) / step);
}
const _tip = new Vec3();

/**
 * Where along the step from `a` to `b` a shot meets a ducked foe (entities/evade.ts), or -1: within its circle and
 * under `top`, what's left of it over the ground (a cap over its body). Its body is met by the hulls of its skinned
 * limbs, which leave a cap's top out: aimed at a ducked Sporecaller's cap, at its feet, an arrow flew on through it.
 */
function strikesDucked(e: Enemy, top: number, a: Vec3, b: Vec3, around: number): number {
  const t = entry(a.x, a.z, b.x - a.x, b.z - a.z, e.pos.x, e.pos.z, e.radius + around);
  if (t < 0) return -1;
  return a.y + (b.y - a.y) * t < top + around ? t : -1;
}
