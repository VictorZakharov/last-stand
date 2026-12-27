// What a piece of gear touches in the pose studio: the ground, what he sits on, his body and his arms. Read by points
// over the piece, close enough together that a haft's middle isn't missed between its two ends.
import { Mat4, Mesh, Vec3, type Node } from '../../src/engine/api/index.ts';
import { bodyShape, type BodyShape, type Limb } from '../../src/entities/models/anatomy.ts';
import type { Joints } from '../../src/entities/models/rig.ts';
import type { Motion } from './motion.ts';

/** how far apart a piece's points may be (m) */
const APART = 0.03;
/** a bench's board (m), and how deep one is, unsaid */
export const BOARD = 0.08;
/** Depth of the bench used for contact checks. */
export const BENCH_DEEP = 0.5;
/** Height of the seat surface. */
export const SEAT_TOP = 0.6;
/** how far a seat goes to either side of him (m) */
export const SEAT_HALF = 1.1;
/** how thick his shin is (the rig's units) */
const SHIN = 0.06;

/** Points over the drawn surface of `node`, in its own frame: its corners, and along its longer edges between them. */
export function pointsOver(node: Node): Vec3[] {
  const into = node.matrixWorld.clone().invert();
  const points: Vec3[] = [];
  node.traverseVisible((part) => {
    if (!(part instanceof Mesh)) return;
    const local = into.clone().multiply(part.matrixWorld);
    const { index, attributes: { position } } = part.geometry;
    const corner = (k: number) => {
      return new Vec3().fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(local);
    };
    const count = index ? index.count : position.count;
    for (let k = 0; k + 2 < count; k += 3) {
      const [a, b, c] = [corner(k), corner(k + 1), corner(k + 2)];
      points.push(a);
      for (const [from, to] of [[a, b], [b, c], [c, a]]) {
        const parts = Math.floor(from.distanceTo(to) / APART);
        for (let i = 1; i < parts; i++) points.push(from.clone().lerp(to, i / parts));
      }
    }
  });
  return thinned(points);
}

/** `points`, one of each few that lie together. */
function thinned(points: Vec3[]): Vec3[] {
  const cells = new Map<string, Vec3>();
  const cell = APART / 3;
  for (const point of points) {
    cells.set([point.x, point.y, point.z].map((v) => Math.round(v / cell)).join(), point);
  }
  return [...cells.values()];
}

/** How far ahead of the seat's middle its front is, `y` up (m): none over or under it. */
function frontAt(seat: Motion['seat'], y: number): number {
  if (!seat || seat.kind === 'ground') return -Infinity;
  const top = seat.top ?? SEAT_TOP;
  if (seat.kind === 'log') {
    const radius = top / 2;
    const over = Math.abs(y - radius);
    return over < radius ? Math.sqrt(radius * radius - over * over) : -Infinity;
  }
  return y > top - BOARD && y < top ? (seat.depth ?? BENCH_DEEP) / 2 : -Infinity;
}

/** How far a seat goes to either side of him (m): a log or a bench runs on, a stool is no wider than it's deep. */
export const sideOf = (seat: Motion['seat']): number => (
  seat?.kind === 'stool' ? (seat.depth ?? BENCH_DEEP) / 2 : SEAT_HALF
);

/** How far ahead `points` (world) must go for the piece to stand just clear of the seat, leaning on it (m). */
export function clearOfSeat(points: Vec3[], seat: Motion['seat']): number {
  const side = sideOf(seat);
  const ahead = Math.max(...points.map(({ x, y, z }) => (Math.abs(x) < side ? frontAt(seat, y) - z : -Infinity)));
  return Number.isFinite(ahead) ? ahead : 0;
}

/** How deep the deepest of `points` (world) is in the seat (m). */
export function depthInSeat(points: Vec3[], seat: Motion['seat']): number {
  if (!seat || seat.kind === 'ground') return 0;
  const top = seat.top ?? SEAT_TOP;
  const side = sideOf(seat);
  let deepest = 0;
  for (const { x, y, z } of points) {
    if (Math.abs(x) > side) continue;
    const half = frontAt(seat, y);
    if (Math.abs(z) >= half) continue;
    const depth = seat.kind === 'log'
      ? top / 2 - Math.hypot(y - top / 2, z)
      : Math.min(half - Math.abs(z), top - y, y - top + BOARD);
    deepest = Math.max(deepest, depth);
  }
  return deepest;
}

/** Which of `shape`'s solids `points` (world) are deepest in, their world matrices up to date. */
export function depthInSolids(points: Vec3[], shape: BodyShape): { part: string; depth: number } {
  let worst = { part: '', depth: 0 };
  const local = new Vec3();
  for (const { name, at, c, r } of shape.solids) {
    const into = new Mat4().copy(at.matrixWorld).invert();
    for (const point of points) {
      local.copy(point).applyMatrix4(into).sub(c);
      const out = Math.hypot(local.x / r.x, local.y / r.y, local.z / r.z);
      if (out >= 1) continue;
      // (to the nearest skin, not out along the line from its middle: by that line a hilt at his hip, beside the end of
      // a long thigh, read 12 cm deep where it was 3)
      const slope = Math.hypot(local.x / r.x ** 2, local.y / r.y ** 2, local.z / r.z ** 2);
      const depth = Math.min(r.x, r.y, r.z, ((1 - out) * out) / Math.max(slope, 1e-6));
      if (depth > worst.depth) worst = { part: name, depth };
    }
  }
  return worst;
}

/** What of his body `points` (world) are in, deepest first: his trunk, his head and his legs (his arms: `depthInLimb`).
 *  `j`'s world matrices up to date. */
export function depthInBody(points: Vec3[], j: Joints, shape = bodyShape(j)): { part: string; depth: number } {
  let worst = depthInSolids(points, shape);
  for (const [name, knee, ankle] of [['shinL', j.kneeL, j.ankleL], ['shinR', j.kneeR, j.ankleR]] as const) {
    const depth = depthInBar(points, knee.getWorldPosition(new Vec3()), ankle.getWorldPosition(new Vec3()), SHIN);
    if (depth > worst.depth) worst = { part: name, depth };
  }
  return worst;
}

/** The belt over a hero's waist as it's drawn (mage.ts's `belt`, warrior.ts's strap across his
 *  hips): it stands 3 to 5 cm
 *  off his body's own shape, and a wand on its way to its hook sank into it unread. */
const BELTS = {
  mage: { on: 'spine', y: 0.02, r: [0.167, 0.09, 0.155] },
  warrior: { on: 'hips', y: 0.02, r: [0.205, 0.09, 0.175] },
} as const;

/** His belt alone, for what goes onto it (`depthInBody`'s shape): none for a hero who hangs nothing there. */
export function beltShape(j: Joints, hero: string): BodyShape {
  const belt = BELTS[hero as keyof typeof BELTS];
  const solids = belt ? [{ name: 'belt', at: j[belt.on], c: new Vec3(0, belt.y, 0), r: new Vec3(...belt.r) }] : [];
  return { solids, limbs: [], pairs: [] };
}

/** How deep the deepest of `points` (world) is in one of his arms' limbs (m). */
export function depthInLimb(points: Vec3[], { a, pa, b, pb, r }: Limb): number {
  return depthInBar(points, pa.clone().applyMatrix4(a.matrixWorld), pb.clone().applyMatrix4(b.matrixWorld), r);
}

/** `node` as a round bar along its own +y, as thick as most of it is: a quiver, its arrows with it. */
export function barOf(node: Node, name: string): Limb {
  const points = pointsOver(node);
  const heights = points.map(({ y }) => y);
  const wide = points.map(({ x, z }) => Math.hypot(x, z)).sort((a, b) => a - b);
  const [low, high] = [Math.min(...heights), Math.max(...heights)];
  return { name, a: node, pa: new Vec3(0, low, 0), b: node, pb: new Vec3(0, high, 0), r: wide[wide.length >> 1] };
}

/** How deep the deepest of `points` is in a round bar `thick` round the line `from` `to`. */
function depthInBar(points: Vec3[], from: Vec3, to: Vec3, thick: number): number {
  const along = to.clone().sub(from);
  const local = new Vec3();
  let deepest = 0;
  for (const point of points) {
    const share = Math.min(1, Math.max(0, local.copy(point).sub(from).dot(along) / along.lengthSq()));
    deepest = Math.max(deepest, thick - local.addScaledVector(along, -share).length());
  }
  return deepest;
}

/** how near its rim an arm may pass a shield's edge: a hand holds it there (m) */
const RIM = 0.01;

/** How far the `bones` (each from one end to the other, world) go through a shield's face (m, the shorter side of it):
 *  `corners` its points and `shield` where it is, its face to its own +z. Nothing excuses it: a hand on its strap or
 *  its rim is on one side of it. */
export function throughFace(bones: [Vec3, Vec3][], corners: Vec3[], shield: Mat4): number {
  const into = shield.clone().invert();
  const wide = Math.max(...corners.map(({ x, y }) => Math.hypot(x, y)));
  const face = corners.filter(({ x, y }) => Math.hypot(x, y) > wide * 0.5).map(({ z }) => z).sort((a, b) => a - b);
  const plane = face[face.length >> 1];
  let furthest = 0;
  for (const [from, to] of bones) {
    const a = from.clone().applyMatrix4(into);
    const b = to.clone().applyMatrix4(into);
    const [before, after] = [a.z - plane, b.z - plane];
    if (before * after >= 0) continue;
    const at = a.lerp(b, before / (before - after));
    if (Math.hypot(at.x, at.y) > wide - RIM) continue;
    furthest = Math.max(furthest, Math.min(Math.abs(before), Math.abs(after)));
  }
  return furthest;
}

/** The body's shape with this arm's pairs alone, his thighs among what it keeps out of. */
export function armOnly(shape: BodyShape, left: boolean): BodyShape {
  const own = left ? 'L' : 'R';
  const pairs = shape.pairs.filter(([limb]) => limb.name.endsWith(` ${own}`));
  const lower = shape.limbs.filter(({ name }) => name === `forearm ${own}` || name === `hand ${own}`);
  for (const thigh of shape.solids.filter(({ name }) => name.startsWith('thigh'))) {
    for (const limb of lower) pairs.push([limb, thigh]);
  }
  return { ...shape, pairs };
}
