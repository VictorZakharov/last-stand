// The keep's knotted rugs, all on one small sheet. A rug is the same to either side of both its middles, so only its
// quarter is painted and the floor's four quarters show it mirrored: twice as fine for the same texture. A runner is
// painted half across and repeats along.
import { Geometry, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid, type Patch } from './eased';
import { add } from './kit';
import type { CastleMats } from './mats';
import { disc, inPlace, leaf, patchIn, star, threads, type Pen, type Place, type Sheet } from './sheet';

/** each rug's quarter (its outer corner at the top left, its middle at the bottom right), and the runner's half */
const RUGS = {
  madder: [0, 0, 320, 224], indigo: [320, 0, 320, 224],
  madderRound: [0, 224, 256, 256], indigoRound: [256, 224, 256, 256],
  runner: [512, 224, 128, 256],
} as const satisfies Record<string, Place>;
export type Rug = Exclude<keyof typeof RUGS, 'runner' | `${string}Round`>;

interface Dyes { field: string; deep: string; gold: string; wool: string; other: string }
const DYES: Record<Rug, Dyes> = {
  madder: { field: '#6e1f1c', deep: '#1d2a44', gold: '#b08a4c', wool: '#c9b48a', other: '#3f5474' },
  indigo: { field: '#22324f', deep: '#5c1b1a', gold: '#a98649', wool: '#c2ae88', other: '#8a3a2c' },
};

/** A running stem along a border, a leaf either side of it in turn and a flower at each bend. */
function runningStem(pen: Pen, long: number, y: number, swing: number, step: number, { gold, wool, other }: Dyes): void {
  pen.lineWidth = 1.6;
  pen.strokeStyle = gold;
  pen.beginPath();
  for (let x = 0; x <= long; x += 2) pen.lineTo(x, y + Math.sin((x / step) * Math.PI) * swing);
  pen.stroke();
  for (let k = 0; k * step < long + step; k++) {
    const x = (k + 0.5) * step, up = k % 2 ? -1 : 1;
    const at = y + up * swing;
    star(pen, x, at, swing * 0.85, 8, 0.62, wool);
    star(pen, x, at, swing * 0.52, 4, 0.5, other);
    disc(pen, x, at, swing * 0.15, gold);
    leaf(pen, x + step * 0.3, y + up * swing * 0.45, step * 0.34, swing * 0.24, up * 0.9, wool);
    leaf(pen, x - step * 0.3, y + up * swing * 0.45, step * 0.34, swing * 0.24, Math.PI - up * 0.9, gold);
  }
}

/** A great medallion about (x, y): rings of petals, the outermost pointed. */
function medallion(pen: Pen, x: number, y: number, r: number, { field, deep, gold, wool, other }: Dyes): void {
  star(pen, x, y, r, 16, 0.86, gold);
  star(pen, x, y, r * 0.965, 16, 0.86, deep);
  for (let k = 0; k < 16; k++) {
    const angle = (k * Math.PI) / 8;
    leaf(pen, x + Math.cos(angle) * r * 0.56, y + Math.sin(angle) * r * 0.56, r * 0.32, r * 0.075, angle, k % 2 ? gold : wool);
    disc(pen, x + Math.cos(angle + Math.PI / 16) * r * 0.76, y + Math.sin(angle + Math.PI / 16) * r * 0.76, r * 0.026, gold);
  }
  star(pen, x, y, r * 0.58, 8, 0.8, gold);
  star(pen, x, y, r * 0.54, 8, 0.8, field);
  for (let k = 0; k < 8; k++) {
    const angle = (k * Math.PI) / 4;
    leaf(pen, x + Math.cos(angle) * r * 0.14, y + Math.sin(angle) * r * 0.14, r * 0.34, r * 0.09, angle, wool);
    leaf(pen, x + Math.cos(angle) * r * 0.18, y + Math.sin(angle) * r * 0.18, r * 0.24, r * 0.045, angle, other);
  }
  star(pen, x, y, r * 0.18, 8, 0.6, gold);
  disc(pen, x, y, r * 0.07, deep);
}

/** A field sown with small knots, each its own. */
function sown(pen: Pen, x0: number, y0: number, x1: number, y1: number, step: number, { gold, wool, other }: Dyes): void {
  for (let row = 0; y0 + row * step < y1; row++) {
    for (let k = 0; x0 + k * step < x1; k++) {
      const [x, y] = [x0 + (k + (row % 2 ? 0.5 : 0)) * step, y0 + row * step];
      star(pen, x, y, step * 0.2, 4, 0.4, (k + row) % 3 ? gold : wool);
      disc(pen, x, y, step * 0.05, other);
    }
  }
}

/** A rug's quarter: guard stripes, a border of running flowers, a field of knots, a corner spandrel and the medallion. */
function quarter(pen: Pen, wide: number, tall: number, dyes: Dyes): void {
  const { field, deep, gold, wool } = dyes;
  const inset = (by: number, dye: string): void => {
    pen.fillStyle = dye;
    pen.fillRect(by, by, wide, tall);
  };
  inset(0, '#1c1310');
  inset(3, gold);
  inset(5, deep);
  inset(44, gold);
  inset(46, wool);
  inset(48.5, deep);
  inset(52, gold);
  inset(53.5, field);
  runningStem(pen, wide, 24.5, 9.5, 27, dyes);
  pen.save();
  pen.transform(0, 1, 1, 0, 0, 0);
  runningStem(pen, tall, 24.5, 9.5, 27, dyes);
  pen.restore();
  // (the corner where the two borders meet: a square of its own over their ends)
  pen.fillStyle = deep;
  pen.fillRect(5, 5, 39, 39);
  star(pen, 24.5, 24.5, 17, 8, 0.7, gold);
  star(pen, 24.5, 24.5, 14.5, 8, 0.7, field);
  star(pen, 24.5, 24.5, 8, 8, 0.5, wool);
  sown(pen, 64, 64, wide, tall, 19, dyes);
  pen.save();
  pen.beginPath();
  pen.rect(53.5, 53.5, wide, tall);
  pen.clip();
  medallion(pen, 53, 53, 74, dyes);
  pen.restore();
  medallion(pen, wide, tall, Math.min(wide, tall) - 64, dyes);
  // (a pendant off the medallion along the rug's length)
  const reach = wide - Math.min(wide, tall) + 64;
  star(pen, reach - 26, tall, 26, 8, 0.72, gold);
  star(pen, reach - 26, tall, 22, 8, 0.72, deep);
  star(pen, reach - 26, tall, 12, 4, 0.5, wool);
}

/** A round carpet's quarter, its middle at the bottom right. */
function roundQuarter(pen: Pen, wide: number, tall: number, dyes: Dyes): void {
  const { field, deep, gold, wool, other } = dyes;
  const ring = (r: number, dye: string): void => disc(pen, wide, tall, r * wide, dye);
  ring(1.45, '#1c1310');
  ring(0.985, gold);
  ring(0.975, deep);
  ring(0.8, gold);
  ring(0.79, wool);
  ring(0.778, field);
  for (let k = 0; k <= 8; k++) {
    const angle = Math.PI + (k * Math.PI) / 16;
    const at = (r: number): [number, number] => [wide + Math.cos(angle) * r * wide, tall + Math.sin(angle) * r * wide];
    star(pen, ...at(0.887), 17, 8, 0.66, k % 2 ? gold : wool);
    star(pen, ...at(0.887), 10, 4, 0.5, k % 2 ? field : other);
    const between = angle + Math.PI / 32;
    leaf(pen, wide + Math.cos(between) * 0.83 * wide, tall + Math.sin(between) * 0.83 * wide, 29, 6, between, gold);
    for (const way of [-1, 1]) disc(pen, ...at(0.887 + way * 0.055), 2.4, wool);
    star(pen, ...at(0.68), 10, 4, 0.42, k % 2 ? gold : wool);
  }
  medallion(pen, wide, tall, wide * 0.6, dyes);
}

/** The runner's half: its long border, and a chain of lozenges down its middle. */
function runner(pen: Pen, wide: number, tall: number): void {
  const dyes = DYES.indigo;
  const { field, deep, gold, wool, other } = dyes;
  for (const [x, dye] of [[0, '#1c1310'], [2, gold], [5, deep], [32, gold], [34, wool], [36.5, field]] as const) {
    pen.fillStyle = dye;
    pen.fillRect(x, 0, wide, tall);
  }
  pen.save();
  pen.transform(0, 1, 1, 0, 0, 0);
  runningStem(pen, tall, 18.5, 6.5, tall / 12, dyes);
  pen.restore();
  for (let k = -1; k <= 4; k++) {
    const y = (k + 0.5) * (tall / 4);
    star(pen, wide, y, 34, 4, 0.72, k % 2 ? gold : wool);
    star(pen, wide, y, 30.5, 4, 0.72, k % 2 ? deep : other);
    star(pen, wide, y, 15, 8, 0.55, gold);
    disc(pen, wide, y, 4, field);
    star(pen, wide - 46, y + tall / 8, 13, 8, 0.6, gold);
    star(pen, wide - 46, y + tall / 8, 7, 4, 0.5, wool);
  }
}

export const RUG_SHEET: Sheet = {
  wide: 640, tall: 480, share: 1,
  paint: (pen) => {
    inPlace(pen, RUGS.madder, (wide, tall) => quarter(pen, wide, tall, DYES.madder));
    inPlace(pen, RUGS.indigo, (wide, tall) => quarter(pen, wide, tall, DYES.indigo));
    inPlace(pen, RUGS.madderRound, (wide, tall) => roundQuarter(pen, wide, tall, DYES.madder));
    inPlace(pen, RUGS.indigoRound, (wide, tall) => roundQuarter(pen, wide, tall, DYES.indigo));
    inPlace(pen, RUGS.runner, (wide, tall) => runner(pen, wide, tall));
    threads(pen, 640, 480, mulberry(12));
  },
};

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

/** A runner from z0 to z1 about x, `wide` across. */
export function runnerRug(node: Node, mats: CastleMats, x: number, z0: number, z1: number, wide: number): void {
  const patch = patchIn(RUG_SHEET, RUGS.runner);
  const each = wide * 1.0;
  const count = Math.max(1, Math.round((z1 - z0) / each));
  const long = (z1 - z0) / count;
  const quads = Array.from({ length: count }, (_, k) => [-1, 1].map((side) =>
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
  const { u0, v0, u1, v1 } = patchIn(RUG_SHEET, RUGS.runner);
  const laid = new Laid();
  let gone = 0;
  const midway = ({ left, right }: Row): Vec3 => left.clone().add(right).multiplyScalar(0.5);
  for (let k = 1; k < rows.length; k++) {
    const [from, to] = [rows[k - 1], rows[k]];
    const along = midway(to).sub(midway(from));
    const long = along.length() / wide;
    if (long < 1e-5) continue;
    const out = to.right.clone().sub(to.left).cross(along).normalize();
    // (cut where the pattern begins again)
    for (let done = 0; done < long - 1e-6;) {
      const at = gone % 1;
      const step = Math.min(long - done, 1 - at);
      const across = (share: number, u: number, v: number, side: number): number => {
        const [left, right] = [from.left.clone().lerp(to.left, share), from.right.clone().lerp(to.right, share)];
        return laid.corner(left.lerp(right, side), out, u, v);
      };
      const [near, far] = [done / long, (done + step) / long];
      const [low, high] = [v0 + (v1 - v0) * at, v0 + (v1 - v0) * (at + step)];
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
