// The keep's knotted rugs, all on one small sheet (`rugPainting.ts`). A rug's quarter is painted and the floor's four
// quarters show it mirrored: twice as fine for the same texture. A runner is painted half across, panel by panel along.
import { Geometry, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid, type Patch } from './eased';
import { add } from './kit';
import type { CastleMats } from './mats';
import { RUG_SHEET, RUGS, type Rug } from './rugPainting';
import { patchIn } from './sheet';

/** how thick a rug lies (m) */
const THICK = 0.012;

const UP = new Vec3(0, 1, 0);

/** Flat faces on the floor, looking up: each its two corners (x, z) and the patch it shows, from the first to the second. */
function flat(quads: readonly (readonly [x0: number, z0: number, x1: number, z1: number, patch: Patch])[], y = THICK): Geometry {
  const laid = new Laid();
  for (const [x0, z0, x1, z1, { u0, v0, u1, v1 }] of quads) {
    const corner = (x: number, z: number, u: number, v: number): number => laid.corner(new Vec3(x, y, z), UP, u, v);
    laid.quad(corner(x0, z0, u0, v1), corner(x1, z0, u1, v1), corner(x1, z1, u1, v0), corner(x0, z1, u0, v0), UP);
  }
  return laid.geometry();
}

/** A rug's edge down to the floor. */
function edge(halfX: number, halfZ: number): Geometry {
  const laid = new Laid();
  const corners = [[-halfX, -halfZ], [halfX, -halfZ], [halfX, halfZ], [-halfX, halfZ]];
  corners.forEach(([x0, z0], k) => {
    const [x1, z1] = corners[(k + 1) % 4];
    const out = new Vec3(x0 + x1, 0, z0 + z1).normalize();
    const long = Math.hypot(x1 - x0, z1 - z0);
    laid.quad(laid.corner(new Vec3(x0, 0, z0), out, 0, 0), laid.corner(new Vec3(x1, 0, z1), out, long, 0),
      laid.corner(new Vec3(x1, THICK, z1), out, long, 0.02), laid.corner(new Vec3(x0, THICK, z0), out, 0, 0.02), out);
  });
  return laid.geometry();
}

/** a rug's warp at its ends: how far apart its knots are, how far out of the weave, how long the threads hang past them and
 *  how thick one is (m), and how many a knot lets go */
const WARP = { apart: 0.045, knot: 0.017, loose: 0.05, thread: 0.0042, threads: 4 };

/** The ends of a rug `breadth` across, at x = `long` either way: its warp gathered to a knot every few centimetres and let
 *  go past it, no two threads the same length or quite straight. One strip a tuft read as a row of tabs from standing. */
function fringe(long: number, breadth: number): Geometry {
  const laid = new Laid();
  const rng = mulberry(Math.round(long * 1000 + breadth * 10));
  const tufts = Math.round((breadth * 2) / WARP.apart);
  for (const end of [-1, 1]) {
    for (let k = 0; k < tufts; k++) {
      const z = ((k + 0.5) / tufts - 0.5) * (breadth * 2 - 0.012);
      const [knot, lean] = [WARP.knot + (rng() - 0.5) * 0.004, (rng() - 0.5) * 0.016];
      const corner = (out: number, high: number, across: number): number =>
        laid.corner(new Vec3(end * (long + out), high, z + across), UP, out * 4, across * 4);
      laid.quad(corner(-0.001, THICK - 0.002, -0.014), corner(-0.001, THICK - 0.002, 0.014), corner(knot, 0.0085, 0.0035), corner(knot, 0.0085, -0.0035), UP);
      laid.quad(corner(knot - 0.004, 0.0105, 0), corner(knot + 0.002, 0.0105, 0.006), corner(knot + 0.009, 0.0105, 0), corner(knot + 0.002, 0.0105, -0.006), UP);
      for (let thread = 0; thread < WARP.threads; thread++) {
        const share = (thread / (WARP.threads - 1)) * 2 - 1;
        const far = knot + WARP.loose * (0.74 + 0.4 * rng()), across = share * 0.0145 + lean + (rng() - 0.5) * 0.004;
        const [root, high] = [share * 0.003, 0.003 + (thread % 2) * 0.0012];
        laid.quad(corner(knot + 0.005, 0.0075, root - WARP.thread / 2), corner(knot + 0.005, 0.0075, root + WARP.thread / 2),
          corner(far, high, across + WARP.thread / 2), corner(far, high, across - WARP.thread / 2), UP);
      }
    }
  }
  return laid.geometry();
}

const shown = (mesh: Mesh): Mesh => {
  mesh.castShadow = false;
  return mesh;
};

/** A rug about (x, z), `wide` by `deep`: whichever is longer, its fringes are at its ends. */
export function rug(node: Node, mats: CastleMats, x: number, z: number, wide: number, deep: number, kind: Rug): void {
  const rugNode = new Node();
  rugNode.position.set(x, 0, z);
  if (deep > wide) rugNode.rotation.y = Math.PI / 2;
  node.add(rugNode);
  const [long, breadth] = [Math.max(wide, deep) / 2, Math.min(wide, deep) / 2];
  const patch = patchIn(RUG_SHEET, RUGS[kind]);
  const quarters = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx * long, sz * breadth, 0, 0, patch] as const));
  shown(add(rugNode, flat(quarters), mats.rug));
  shown(add(rugNode, edge(long, breadth), mats.sack));
  shown(add(rugNode, fringe(long, breadth), mats.canvas));
}

/** what a long runner is woven of between its ends, the great medallion midway */
const PANELS = ['runnerVine', 'runnerLozenge', 'runnerTower', 'runnerMedallion', 'runner'] as const;

/** The `count` panels of a long runner, its first end's first: an end's border at either, and between them no panel beside
 *  another like it, those that come again turned about. */
function dealt(count: number): Patch[] {
  const turned = ({ u0, v0, u1, v1 }: Patch): Patch => ({ u0, v0: v1, u1, v1: v0 });
  const end = patchIn(RUG_SHEET, RUGS.runnerEnd);
  const between = count - 2;
  if (between < 0) return [patchIn(RUG_SHEET, RUGS.runnerMedallion)];
  const first = PANELS.indexOf('runnerMedallion') - Math.floor(between / 2) + PANELS.length * 4;
  return [end, ...Array.from({ length: between }, (_, k) => {
    const patch = patchIn(RUG_SHEET, RUGS[PANELS[(first + k) % PANELS.length]]);
    return k >= PANELS.length ? turned(patch) : patch;
  }), turned(end)];
}

/** A runner from z0 to z1 about x, `wide` across. */
export function runnerRug(node: Node, mats: CastleMats, x: number, z0: number, z1: number, wide: number): void {
  const count = Math.max(1, Math.round((z1 - z0) / wide));
  const long = (z1 - z0) / count;
  const quads = dealt(count).map((patch, k) => [-1, 1].map((side) =>
    [x + (side * wide) / 2, z0 + k * long, x, z0 + (k + 1) * long, patch] as const)).flat();
  shown(add(node, flat(quads), mats.rug));
  const rim = new Node();
  rim.position.set(x, 0, (z0 + z1) / 2);
  node.add(rim);
  shown(add(rim, edge(wide / 2, (z1 - z0) / 2), mats.sack));
}

/** A runner woven as the rugs are, laid along a table `long` about z at y, `wide` across, its ends hanging `drop` over the table's. */
export function tableRunner(node: Node, mats: CastleMats, wide: number, y: number, long: number, drop: number): void {
  const { u0, v0, u1, v1 } = patchIn(RUG_SHEET, RUGS.runner);
  const laid = new Laid();
  const count = Math.max(1, Math.round(long / wide));
  // (down over one end, along the top, down over the other: each length of it a repeat of the pattern)
  const face = (from: Vec3, to: Vec3, out: Vec3): void => {
    for (const side of [-1, 1]) {
      const at = (point: Vec3, across: number, v: number): number => laid.corner(new Vec3(across, point.y, point.z), out, across ? u0 : u1, v);
      laid.quad(at(from, (side * wide) / 2, v0), at(from, 0, v0), at(to, 0, v1), at(to, (side * wide) / 2, v1), out);
    }
  };
  const [top, half] = [y + 0.004, long / 2 + 0.004];
  for (let k = 0; k < count; k++) face(new Vec3(0, top, -half + (2 * half * k) / count), new Vec3(0, top, -half + (2 * half * (k + 1)) / count), UP);
  for (const end of [-1, 1]) {
    const out = new Vec3(0, 0, end);
    face(new Vec3(0, y - drop, end * (half + 0.024)), new Vec3(0, top, end * (half + 0.024)), out);
    face(new Vec3(0, top, end * half), new Vec3(0, top, end * (half + 0.024)), UP);
    for (let k = 0; k < 9; k++) {
      const tassel = shapes.cylinder(0.004, 0.009, 0.05, 5);
      shown(add(node, tassel, mats.straw, ((k - 4) / 9) * wide, y - drop - 0.024, end * (half + 0.024)));
    }
  }
  shown(add(node, laid.geometry(), mats.rug));
}

/** A line across a stair's carpet: its two edges there. */
export interface Row { left: Vec3; right: Vec3 }
/** The runner carried up a stair through `rows`, its foot first, about `wide` across: up each step's face and in over it. */
export function stairRunner(node: Node, mats: CastleMats, rows: readonly Row[], wide: number): void {
  const laid = new Laid();
  let gone = 0;
  const midway = ({ left, right }: Row): Vec3 => left.clone().add(right).multiplyScalar(0.5);
  const whole = rows.reduce((sum, row, k) => (k ? sum + midway(row).distanceTo(midway(rows[k - 1])) : 0), 0);
  const panels = dealt(Math.max(1, Math.round(whole / wide)));
  const each = whole / panels.length;
  for (let k = 1; k < rows.length; k++) {
    const [from, to] = [rows[k - 1], rows[k]];
    const along = midway(to).sub(midway(from));
    const long = along.length() / each;
    if (long < 1e-5) continue;
    const out = to.right.clone().sub(to.left).cross(along).normalize();
    // (cut where the pattern begins again)
    for (let done = 0; done < long - 1e-6;) {
      const nth = Math.min(panels.length - 1, Math.floor(gone + 1e-6));
      const at = Math.max(0, gone - nth);
      const step = nth === panels.length - 1 ? long - done : Math.min(long - done, 1 - at);
      const { u0, v0, u1, v1 } = panels[nth];
      const across = (share: number, u: number, v: number, side: number): number => {
        const [left, right] = [from.left.clone().lerp(to.left, share), from.right.clone().lerp(to.right, share)];
        return laid.corner(left.lerp(right, side), out, u, v);
      };
      const [near, far] = [done / long, (done + step) / long];
      // (its foot is the runner's first end, the picture's top)
      const [low, high] = [v1 + (v0 - v1) * at, v1 + (v0 - v1) * Math.min(1, at + step)];
      for (const [a, b, ua, ub] of [[0, 0.5, u0, u1], [0.5, 1, u1, u0]]) {
        laid.quad(across(near, ua, low, a), across(near, ub, low, b), across(far, ub, high, b), across(far, ua, high, a), out);
      }
      done += step;
      gone += step;
    }
  }
  shown(add(node, laid.geometry(), mats.rug));
}

/** A length of the runner's weave hung through `points` (each a middle of it, its near end first), `wide` across x: cloth on a loom. */
export function wovenLength(node: Node, mats: CastleMats, wide: number, points: readonly Vec3[]): void {
  const { u0, v0, u1, v1 } = patchIn(RUG_SHEET, RUGS.runner);
  const laid = new Laid();
  let gone = 0;
  for (let k = 1; k < points.length; k++) {
    const [from, to] = [points[k - 1], points[k]];
    const long = from.distanceTo(to);
    // (cut where the pattern begins again, or a face would run over its repeat)
    for (let done = 0; done < long - 1e-6;) {
      const at = gone % 1;
      const step = Math.min(long - done, (1 - at) * wide * 0.5);
      const [near, far] = [from.clone().lerp(to, done / long), from.clone().lerp(to, (done + step) / long)];
      const out = new Vec3(0, to.z - from.z < 0 ? Math.abs(to.z - from.z) : 0.001, Math.max(0.001, to.y - from.y)).normalize();
      const [va, vb] = [v0 + (v1 - v0) * at, v0 + (v1 - v0) * (at + step / (wide * 0.5))];
      for (let half = 0; half < 4; half++) {
        const [xa, xb] = [(half / 4 - 0.5) * wide, ((half + 1) / 4 - 0.5) * wide];
        const [ua, ub] = half % 2 ? [u1, u0] : [u0, u1];
        const corner = (x: number, point: Vec3, u: number, v: number): number => laid.corner(new Vec3(x, point.y, point.z), out, u, v);
        laid.quad(corner(xa, near, ua, va), corner(xb, near, ub, va), corner(xb, far, ub, vb), corner(xa, far, ua, vb), out);
      }
      done += step;
      gone += step / (wide * 0.5);
    }
  }
  shown(add(node, laid.geometry(), mats.rug));
}

/** A carpet rolled up and tied, lying on y = 0 along x, `long` across its weave and `r` through half of the roll. */
export function rolledRug(node: Node, mats: CastleMats, long: number, r: number, kind: Rug | 'runner'): void {
  const { u0, v0, u1, v1 } = patchIn(RUG_SHEET, RUGS[kind]);
  const laid = new Laid();
  const sides = 20;
  const at = (k: number): Vec3 => new Vec3(0, r - Math.cos((k / sides) * TAU) * r, Math.sin((k / sides) * TAU) * r);
  const outOf = (k: number): Vec3 => new Vec3(0, -Math.cos((k / sides) * TAU), Math.sin((k / sides) * TAU));
  /** how far through the pattern it is at a side: out to its middle and back again */
  const share = (k: number): number => v0 + (v1 - v0) * (1 - Math.abs((k / sides) * 2 - 1));
  for (let k = 0; k < sides; k++) for (const half of [-1, 1]) {
    const corner = (x: number, side: number, u: number): number => laid.corner(at(side).setX(x), outOf(side), u, share(side));
    laid.quad(corner((half * long) / 2, k, u0), corner(0, k, u1), corner(0, k + 1, u1), corner((half * long) / 2, k + 1, u0), outOf(k + 0.5));
  }
  shown(add(node, laid.geometry(), mats.rug));
  for (const side of [-1, 1]) {
    const end = new Node();
    end.position.set((side * long) / 2, r, 0);
    end.rotation.y = (side * Math.PI) / 2;
    node.add(end);
    shown(add(end, shapes.circle(r * 0.985, sides), mats.sack));
    for (let turn = 1; turn <= 4; turn++) shown(add(end, shapes.torus((r * turn) / 4.35, 0.005, 4, 18), turn % 2 ? mats.madder : mats.blue, 0, 0, 0.002));
    shown(add(node, shapes.torus(r + 0.006, 0.011, 5, 20).rotateY(Math.PI / 2), mats.sack, side * long * 0.29, r, 0));
  }
}

/** A round carpet of radius `r`. */
export function roundRug(node: Node, mats: CastleMats, r: number, kind: Rug): void {
  const { u0, v0, u1, v1 } = patchIn(RUG_SHEET, RUGS[`${kind}Round`]);
  const laid = new Laid();
  const middle = laid.corner(new Vec3(0, THICK, 0), UP, u1, v0);
  const steps = 56;
  let before = -1;
  for (let k = 0; k <= steps; k++) {
    const angle = (TAU * k) / steps;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const rim = laid.corner(new Vec3(cos * r, THICK, sin * r), UP, u1 - Math.abs(cos) * (u1 - u0) * 0.985, v0 + Math.abs(sin) * (v1 - v0) * 0.985);
    if (k) laid.triangle(middle, before, rim, UP);
    before = rim;
  }
  shown(add(node, laid.geometry(), mats.rug));
  shown(add(node, shapes.cylinder(r, r, THICK, steps, 1, true), mats.sack, 0, THICK / 2, 0));
}
