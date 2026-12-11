// The bow's frame (`models/bow.ts`): its riser, with the grip, the shelf the arrow lies on and the sight window, the
// brass on it and the sinew under the brass, and the caps on its limbs' ends; for a riser of any length (`BowStyle.riser`,
// models/bowStyles.ts). Every riser has the same grip, shelf and window: only its ends, out past the window and below
// the grip, are stretched or shortened to its length, so the hand and the arrow lie on every bow as on the first.
import { Attribute, CatmullRom3, Geometry, mergeGeometries, Maths, Outline, floats, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { twist, scaleUV } from './armor';
import type { BowStyle } from './bowStyles';

/** the limbs' pockets stand this far in front of the grip (a deflexed riser) */
export const POCKET_Z = 0.03;
/** the arrow's rest above the grip's pivot, on the riser's shelf (the string's nocking point is level with it) */
export const REST_Y = 0.045;
/** the fist's middle on the grip (the bow's frame), below the shelf, and the grip's radius */
export const GRIP = new Vec3(0, -0.0185, 0.003), GRIP_R = 0.022;
/** an arrow's shaft's radius */
export const SHAFT = 0.0055;
/** the shelf the arrow lies on, and the sight window above it, cut past the riser's middle on its right (the bow's frame,
 *  m): the riser no further to the right than `x` from the shelf up to `top`, coming out again in a curve `round` high
 *  above it, the shelf's edge bevelled `bevel` down; the arrow passes at x 0, beside it, on a leather pad (through a round
 *  riser, it ran 3 to 5 cm through the riser and the grip's brass collar at every shot). On the right, as the bow is
 *  canted to the left, so the arrow lies against the riser and the window faces up, to the eyes (on the left it faced
 *  down, away from them, and the riser leaning over it hid the arrow: through the eyes it went in behind the riser). Tall
 *  enough for a fan's five arrows side by side (`FAN_PITCH` in bow.ts) */
const SHELF = REST_Y - SHAFT, WINDOW = { x: SHAFT + 0.0013, top: 0.108, round: 0.03, bevel: 0.0025 };
/** the first bow's half riser, which the riser's points and radii below are given for */
const RISER_FIRST = 0.24;
/** the riser's centre line for a half riser of `RISER_FIRST` (stretched to each riser's by `stretch`): the grip in the
 *  hand, the shelf the arrow lies on, the window cut past the middle (the arrow passes at x 0, beside it; the riser bends
 *  away to the left above the grip, so there's wood left beside the window) and the pockets */
const RISER_LINE: [number, number, number][] = [[0, -RISER_FIRST - 0.01, POCKET_Z], [0, -0.14, 0.022], [0, -0.05, 0.004], [0, 0.025, 0],
  [0.011, 0.075, 0.007], [0.012, 0.15, 0.018], [0, RISER_FIRST + 0.01, POCKET_Z]];
/** the riser's radius by height: wider under the grip's leather, slimmer up to the limbs' pockets */
const RISER_R: [number, number][] = [[-0.25, 0.017], [-0.17, 0.019], [-0.075, 0.0205], [0.035, 0.0205], [0.07, 0.0185], [0.13, 0.0163], [0.2, 0.016], [0.25, 0.017]];
/** the brass rings' heights on the first riser, either side, and the grip's length */
const RING_Y = 0.19, GRIP_L = 0.1;

/** a height on the first riser moved onto a riser of half length `r`: what's past the window's top and below the grip
 *  stretched or shortened, the grip, the shelf and the window as they are */
const stretch = (y: number, r: number): number => {
  const top = 0.15, foot = -0.1;
  if (y > top) return top + (y - top) * (r - top) / (RISER_FIRST - top);
  if (y < foot) return foot + (y - foot) * (r + foot) / (RISER_FIRST + foot);
  return y;
};

/** each geometry non-indexed with a position, normal and uv (made up if it has none), merged */
export function merged(list: Geometry[]): Geometry {
  const clean = list.map((g) => {
    const o = g.index ? g.toNonIndexed() : g;
    if (!o.attributes.normal) o.computeVertexNormals();
    if (!o.attributes.uv) o.setAttribute('uv', new Attribute(new Float32Array(o.attributes.position.count * 2), 2));
    for (const k of Object.keys(o.attributes)) if (!['position', 'normal', 'uv'].includes(k)) o.deleteAttribute(k);
    return o;
  });
  return mergeGeometries(clean)!;
}

/** The riser: a tube along `pts`, its rings `n` evenly along it and more at the shelf and round the window's top, each
 *  level with its seam on the bow's back (+z), cut past the middle at the window (each point there no further left than
 *  the window's face), closed at both ends; its radius at a height `radius`. (Square to the curve, which leans to the
 *  right above the grip, the rings tilted and the shelf's edge stood 4 mm up into the arrow) */
function riserGeometry(pts: Vec3[], n: number, radial: number, radius: (y: number) => number): Geometry {
  const curve = new CatmullRom3(pts);
  const tAt = (y: number): number => { let lo = 0, hi = 1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (curve.getPointAt(m).y < y) lo = m; else hi = m; } return (lo + hi) / 2; };
  const ts = Array.from({ length: n + 1 }, (_, i) => i / n);
  ts.push(tAt(SHELF - WINDOW.bevel), tAt(SHELF));
  for (let k = 0; k <= 8; k++) ts.push(tAt(WINDOW.top + WINDOW.round * k / 8));
  ts.sort((a, b) => a - b);
  const rings = ts.filter((t, i) => i === 0 || t - ts[i - 1] > 1e-4);
  // (the most to the right the riser may be at a height)
  const limit = (y: number): number => (y < SHELF - WINDOW.bevel / 2 ? -Infinity : y <= WINDOW.top ? WINDOW.x
    : y >= WINDOW.top + WINDOW.round ? -Infinity : WINDOW.x - WINDOW.round * (1 - Math.sqrt(1 - ((y - WINDOW.top) / WINDOW.round) ** 2)));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const c = new Vec3(), T = new Vec3(), B = new Vec3();
  rings.forEach((t) => {
    curve.getPointAt(t, c);
    const r = radius(c.y), lim = limit(c.y);
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      pos.push(Math.max(lim, c.x + Math.sin(a) * r), c.y, c.z + Math.cos(a) * r);
      uv.push((k / radial) * 2, t * 5);
    }
  });
  const R = radial + 1;
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < radial; k++) {
    const a = i * R + k, b = a + 1, d = a + R, e = d + 1;
    idx.push(a, b, d, b, e, d);
  }
  // (each end closed with a point a little past it)
  [0, 1].forEach((end) => {
    curve.getPointAt(end, c); curve.getTangentAt(end, T);
    const tip = pos.length / 3, r = radius(c.y) * (end ? 0.8 : -0.8), ring = end ? (rings.length - 1) * R : 0;
    pos.push(c.x + T.x * r, c.y + T.y * r, c.z + T.z * r); uv.push(1, end * 5);
    for (let k = 0; k < radial; k++) { const a = ring + k; if (end) idx.push(a, a + 1, tip); else idx.push(a, tip, a + 1); }
  });
  const g = new Geometry();
  g.setAttribute('position', floats(pos, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // (the seam's two copies of each point shaded alike)
  const N = g.attributes.normal as Attribute;
  for (let i = 0; i < rings.length; i++) {
    const a = i * R, b = a + radial;
    B.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, B.x, B.y, B.z); N.setXYZ(b, B.x, B.y, B.z);
  }
  return g;
}

/** A riser of half length `r` (to its limbs' pockets), and where it runs at a height. */
class RiserLine {
  readonly points: Vec3[];
  readonly curve: CatmullRom3;
  private readonly radii: [number, number][];

  constructor(readonly r: number) {
    this.points = RISER_LINE.map(([x, y, z]) => new Vec3(x, stretch(y, r), z));
    this.radii = RISER_R.map(([y, rr]): [number, number] => [stretch(y, r), rr]);
    this.curve = new CatmullRom3(this.points);
  }

  /** its radius at height `y` */
  radius(y: number): number {
    const radii = this.radii, k = radii.findIndex(([ky]) => ky >= y);
    if (k <= 0) return radii[k < 0 ? radii.length - 1 : 0][1];
    const [y0, r0] = radii[k - 1], [y1, r1] = radii[k];
    return r0 + (r1 - r0) * Maths.smoothstep(y, y0, y1);
  }

  /** its centre at height `y`, its radius there and its lean */
  at(y: number): { p: Vec3; r: number; lean: number } {
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (this.curve.getPointAt(mid).y < y) lo = mid; else hi = mid; }
    const t = (lo + hi) / 2, d = this.curve.getTangentAt(t);
    return { p: this.curve.getPointAt(t), r: this.radius(y), lean: Math.atan2(d.z, d.y) };
  }
}

/** The riser of half length `r`. */
export function riserOf(r: number): Geometry {
  const line = new RiserLine(r);
  return riserGeometry(line.points, 72, 16, (y) => line.radius(y));
}

/** The grip, the same on every riser: leather wrapped in a raised spiral of thong between two brass collars (the
 *  fittings'), below the shelf; the shelf a leather pad round the riser, its top just under the arrow, and a strip of
 *  leather on the window's face beside the arrow. */
export function gripOf(): Geometry {
  const line = new RiserLine(RISER_FIRST), sh = line.at(SHELF - 0.002), pad = sh.r + 0.0008;
  return merged([
    scaleUV(shapes.cylinder(0.0222, 0.0222, GRIP_L, 16), 2, 2).translate(0, GRIP.y, GRIP.z),
    twist(GRIP_L * 0.94, 0.0226, 0.0021, 7).translate(0, GRIP.y + GRIP_L * 0.47, GRIP.z),
    shapes.cylinder(pad, pad, 0.0036, 18).translate(sh.p.x, SHELF - 0.0002 - 0.0018, sh.p.z),
    shapes.box(0.0008, 0.017, 0.022).translate(WINDOW.x - 0.0004, SHELF + 0.0085, line.at(SHELF + 0.0085).p.z),
  ]);
}

/** The brass on a riser of half length `r`: collars at the grip's ends, rings out towards the limbs (`rings`), and a leaf
 *  inlaid on the riser's face to the archer (`leaf`: -z, which is all he sees of it through his own eyes). */
export function fittingsOf(r: number, rings: boolean, leaf: boolean): Geometry {
  const line = new RiserLine(r), brass: Geometry[] = [];
  for (const y of [GRIP.y - GRIP_L / 2 - 0.003, GRIP.y + GRIP_L / 2 + 0.003]) brass.push(shapes.cylinder(0.0236, 0.0236, 0.006, 18).translate(0, y, GRIP.z));
  if (rings) for (const s of [-1, 1]) {
    const c = line.at(stretch(s * RING_Y, r));
    brass.push(shapes.cylinder(c.r + 0.0016, c.r + 0.0016, 0.007, 18).rotateX(c.lean).translate(c.p.x, c.p.y, c.p.z));
  }
  if (leaf) {
    // (above the window)
    const c = line.at(0.145), outline = new Outline();
    outline.moveTo(0, -0.019); outline.quadraticCurveTo(0.0085, -0.002, 0, 0.021); outline.quadraticCurveTo(-0.0085, -0.002, 0, -0.019);
    const lg = shapes.extrude(outline, { depth: 0.0009, bevelEnabled: true, bevelThickness: 0.0003, bevelSize: 0.0004, bevelSegments: 1, curveSegments: 10 });
    // (standing out of the riser's face, laid round it, with a raised midrib down it; turned half round to face -z,
    // as it's the same either side: mirrored, its faces pointed in, #289)
    lg.scale(0.8, 0.8, 1).rotateY(Math.PI);
    const rib = shapes.box(0.001, 0.027, 0.0011).translate(0, 0.0008, -0.0012);
    for (const piece of [lg, rib]) {
      const P = piece.attributes.position;
      // (each point moved onto the riser's round face below it, a fraction of a millimetre proud of it)
      for (let k = 0; k < P.count; k++) { const x = P.getX(k); P.setZ(k, P.getZ(k) - Math.sqrt(Math.max(0, c.r * c.r - x * x)) + 0.0002); }
      brass.push(piece.rotateX(c.lean).translate(c.p.x, c.p.y, c.p.z));
    }
  }
  return merged(brass);
}

/** The dark sinew bound round a riser of half length `r` inside each of its brass rings. */
export function sinewOf(r: number): Geometry {
  const line = new RiserLine(r);
  return merged([-1, 1].map((s) => {
    const c2 = line.at(stretch(s * RING_Y, r) - s * 0.016);
    return twist(0.024, c2.r + 0.0006, 0.0014, 9).rotateX(c2.lean).translate(c2.p.x, c2.p.y + 0.012, c2.p.z);
  }));
}

/** The cap on a limb's end, along its +y from the limb's last point, for the first bow's tip (9 mm half wide, 5 thick:
 *  `Bow` scales it to its own): polished horn over the end with a groove the string's loop sits in (flat as the limb
 *  is), a small plain nock, or a six-sided crystal standing out past the end. */
export function capGeometry(kind: BowStyle['cap']): Geometry {
  if (kind === 'crystal') {
    // (its foot in a collar of the limb's end, a long six-sided prism out past it, cut to a point)
    return shapes.lathe([[0.0085, -0.018], [0.0098, -0.004], [0.0102, 0.006], [0.0094, 0.042], [0.0062, 0.056], [0.0001, 0.07]].map(([x, y]) => new Vec2(x, y)), 6).scale(1, 1, 0.75);
  }
  if (kind === 'nock') {
    // (shorter and slimmer than the horn tip, its groove nearer its end)
    return shapes.lathe([[0.0102, -0.02], [0.0106, -0.004], [0.0096, 0], [0.0079, 0.003], [0.0091, 0.0068], [0.0078, 0.0145], [0.0042, 0.0205], [0.0001, 0.0225]].map(([x, y]) => new Vec2(x, y)), 12).scale(1, 1, 0.6);
  }
  return shapes.lathe([[0.0109, -0.026], [0.0113, -0.005], [0.0101, 0], [0.0083, 0.0035], [0.0097, 0.0085], [0.009, 0.019], [0.0066, 0.029], [0.0026, 0.0355], [0.0001, 0.0365]].map(([x, y]) => new Vec2(x, y)), 14).scale(1, 1, 0.6);
}
