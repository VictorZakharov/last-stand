// The chamber's crystals (world/trials/cavern.ts on its walls, cliffs and roof; world/houses/trials.ts among the rocks of
// the island, each of those a light of its own): clusters growing out of the rock as quartz does, never floating. Each is
// a lump of rock sunk into what it grows from, and out of it a few faceted shafts of different thickness, leaning apart,
// the largest at its heart, small ones crowding round their feet; each shaft six-sided, uneven, coming to a point, its
// colour its own (cold cyan, ice, teal, a violet blue), glowing from within: brightest down its middle and toward its
// tip, its edges darker (its emissive map, one column a tint). From Kenneth's round 5: the crystals were plain prisms
// standing loose, and the shards along the walls hung in the air off the rock. A cluster is built in its own frame, +y
// out of the rock, and laid where it grows by a matrix: every shaft in the chamber is one geometry of a group's, every
// rock under them merged with the cavern's.
import { floats, Geometry, LitMaterial, Mat4, Quat, Vec3 } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { nearGlow } from '../../core/materials';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { TAU } from '../../util';
import { boulderGeo } from '../props';

/** the tints a shaft glows in (linear RGB), one a column of the emissive map */
const TINTS: readonly (readonly [number, number, number])[] = [
  [0.42, 0.88, 1.0], [0.78, 0.94, 1.0], [0.3, 0.86, 0.78], [0.55, 0.6, 1.0],
];
/** the emissive map's size (px: a column a tint, across a facet; along a shaft, its foot to its tip) */
const GLOW = { w: 128, h: 64 };

/** The shafts' glow from within: each column a tint, bright down a facet's middle and up toward the tip, its edges and
 *  foot darker, a band of brighter light two thirds up where the shaft is clearest. */
function glowPicture(): ReturnType<typeof textureFromCanvas> {
  const c = canvasOf(GLOW.w, GLOW.h), cx = ctx2d(c), image = cx.createImageData(GLOW.w, GLOW.h);
  const column = GLOW.w / TINTS.length;
  for (let j = 0; j < GLOW.h; j++) {
    for (let i = 0; i < GLOW.w; i++) {
      const tint = TINTS[Math.floor(i / column)], u = (i % column + 0.5) / column, v = 1 - (j + 0.5) / GLOW.h;
      const across = 1 - Math.abs(u * 2 - 1);
      const band = Math.exp(-(((v - 0.68) / 0.12) ** 2));
      const k = (0.3 + 0.7 * across ** 1.4) * (0.4 + 0.45 * v + 0.35 * band);
      const at = (j * GLOW.w + i) * 4;
      image.data[at] = Math.round(255 * Math.min(1, tint[0] * k));
      image.data[at + 1] = Math.round(255 * Math.min(1, tint[1] * k));
      image.data[at + 2] = Math.round(255 * Math.min(1, tint[2] * k));
      image.data[at + 3] = 255;
    }
  }
  cx.putImageData(image, 0, 0);
  return textureFromCanvas(c);
}

/** The crystals' material: glassy and dark where it's lit, glowing from within by its map (`strength` its glow). */
export function crystalMaterial(strength: number): LitMaterial {
  return nearGlow(new LitMaterial({
    color: 0xffffff, vertexColors: true, roughness: 0.16, metalness: 0.08,
    emissive: 0xffffff, emissiveMap: glowPicture(), emissiveIntensity: strength,
  }));
}

/** a shaft's cut (round 23, Kenneth: the crystals read as thin leaves splayed like a plant; "faceted clusters with
 *  depth, bevels and inner glow"): its bevel round the shoulder, as a share of its length and of its width there;
 *  each facet's shade, from `least` to `least + spread` of its glass, by its way round (no random draw: a draw more
 *  moves every cluster placed after); its foot's shade (dark in its rock) and its tip's (catching the most light) */
const CUT = { bevel: 0.07, inset: 0.86, least: 0.62, spread: 0.7, foot: 0.45, tip: 1.5 } as const;

/** Facet `k`'s shade of its shaft (`CUT`), told apart from its neighbours' so the facets read as cut faces. */
function facetShade(k: number, thick: number): number {
  return CUT.least + CUT.spread * (0.5 + 0.5 * Math.sin(k * 2.39 + thick * 37));
}

/** One shaft: six uneven sides narrowing a little up to its shoulder, a bevel round it, then its point; its foot at 0
 *  and its tip `long` m up, `thick` m across its foot. `tint` picks its column of the glow, `shade` its glassy
 *  colour. Its first 54 points are its six sides, nine a side, a side's first point a corner of its foot and its last
 *  the tip (`SHAFT_POINTS`: `rooted` and `lab trials` read them); the bevel's points follow them. */
function shaft(thick: number, long: number, tint: number, shade: readonly number[], rng: () => number): Geometry {
  const corners = Array.from({ length: 6 }, (_, k) => {
    const a = (k / 6) * TAU + (rng() - 0.5) * 0.35, r = thick / 2 * (0.82 + rng() * 0.36);
    return [Math.sin(a) * r, Math.cos(a) * r];
  });
  const shoulder = long * (0.66 + rng() * 0.16), narrow = 0.78 + rng() * 0.12;
  const tip = [(rng() - 0.5) * thick * 0.2, long, (rng() - 0.5) * thick * 0.2];
  // (the side runs up to the bevel's foot; the point's facets start at its top, drawn in)
  const bevelFoot = shoulder - long * CUT.bevel, inset = narrow * CUT.inset;
  const pos: number[] = [], uv: number[] = [], colour: number[] = [];
  const column = 1 / TINTS.length, u0 = tint * column;
  const put = (x: number, y: number, z: number, across: number, k: number): void => {
    pos.push(x, y, z);
    uv.push(u0 + (0.04 + across * 0.92) * column, y / long);
    colour.push(shade[0] * k, shade[1] * k, shade[2] * k);
  };
  for (let k = 0; k < 6; k++) {
    const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 6], lit = facetShade(k, thick);
    // (its side: foot to the bevel)
    put(ax, 0, az, 0, lit * CUT.foot);
    put(bx, 0, bz, 1, lit * CUT.foot);
    put(bx * narrow, bevelFoot, bz * narrow, 1, lit);
    put(ax, 0, az, 0, lit * CUT.foot);
    put(bx * narrow, bevelFoot, bz * narrow, 1, lit);
    put(ax * narrow, bevelFoot, az * narrow, 0, lit);
    // (its facet of the point, from the bevel's top)
    put(ax * inset, shoulder, az * inset, 0, lit * 1.1);
    put(bx * inset, shoulder, bz * inset, 1, lit * 1.1);
    put(tip[0], tip[1], tip[2], 0.5, lit * CUT.tip);
  }
  // (the bevel round its shoulder: a narrow band of facets turned up, catching more light than the sides)
  for (let k = 0; k < 6; k++) {
    const [ax, az] = corners[k], [bx, bz] = corners[(k + 1) % 6], lit = facetShade(k + 3, thick) * 1.2;
    put(ax * narrow, bevelFoot, az * narrow, 0, lit);
    put(bx * narrow, bevelFoot, bz * narrow, 1, lit);
    put(bx * inset, shoulder, bz * inset, 1, lit);
    put(ax * narrow, bevelFoot, az * narrow, 0, lit);
    put(bx * inset, shoulder, bz * inset, 1, lit);
    put(ax * inset, shoulder, az * inset, 0, lit);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.computeVertexNormals();
  return g;
}

/** A ribbon of crystal `wide` m across laid along `spine` (points in order, each with the way out of the rock
 *  there and the way across it, unit), standing `proud` m off it: a vein's glow, in the shafts' map (one column,
 *  `tint`, bright down its middle, its band where the shafts are clearest), drawn by the shafts' material. Its
 *  faces look out along `out`. */
export function veinRibbon(spine: readonly { at: Vec3; out: Vec3; across: Vec3; wide: number }[], tint: number,
  proud: number): Geometry {
  const pos: number[] = [], uv: number[] = [], colour: number[] = [];
  const column = 1 / TINTS.length, u0 = tint * column, shade = [0.62, 0.8, 0.95];
  const edgeOf = (k: number, side: number): Vec3 => {
    const { at, out, across, wide } = spine[k];
    return at.clone().addScaledVector(out, proud).addScaledVector(across, (side * wide) / 2);
  };
  const put = (p: Vec3, across: number, k: number): void => {
    pos.push(p.x, p.y, p.z);
    uv.push(u0 + (0.04 + across * 0.92) * column, 0.5 + 0.25 * Math.sin(k * 0.9));
    colour.push(shade[0], shade[1], shade[2]);
  };
  for (let k = 0; k + 1 < spine.length; k++) {
    const l0 = edgeOf(k, -1), r0 = edgeOf(k, 1), l1 = edgeOf(k + 1, -1), r1 = edgeOf(k + 1, 1);
    put(l0, 0, k);
    put(l1, 0, k + 1);
    put(r0, 1, k);
    put(r0, 1, k);
    put(l1, 0, k + 1);
    put(r1, 1, k + 1);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.computeVertexNormals();
  return g;
}

/** The rock a cluster grows out of: a squat lump sunk into what it stands on, dark and coarse. */
function base(seed: number, size: number): Geometry {
  const g = boulderGeo(seed, 1, 1).toNonIndexed();
  g.scale(size * 1.25, size * 0.55, size * 1.05).translate(0, -size * 0.18, 0);
  g.computeVertexNormals();
  const p = g.attributes.position, colour = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = 0.2 + 0.12 * valueNoise3(p.getX(i) * 3, p.getY(i) * 3, p.getZ(i) * 3, seed);
    colour.set([k * 0.86, k * 0.92, k], i * 3);
  }
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/** a shaft as the clusters laid after it keep off it (round 23, Kenneth: crystals must not "intersect other
 *  props"; `lab trialcrystals`): a capsule along its middle from where it shows to near its tip (shares of its length),
 *  its radius a share of its foot's mean reach; and the points read along it for what it runs into */
const APART = { from: 0.35, to: 0.92, radius: 0.8, along: 8 } as const;

/** A shaft laid, as the clusters after it keep off it: its middle's ends, its radius and its cluster. */
interface Laid { from: Vec3; to: Vec3; radius: number; cluster: number }

/** every shaft laid since the cavern was last built (`crystalsAfresh`), and the clusters grown */
const LAID: Laid[] = [];
let clusters = 0;

/** A new cavern's crystals: none laid yet to keep off. */
export function crystalsAfresh(): void {
  LAID.length = 0;
  clusters = 0;
}

/** Whether a point is inside something a shaft must keep out of (a rock laid on the island). */
export type Blocked = (p: Vec3) => boolean;

/** Shaft `g` as laid, as a capsule (`APART`), of cluster `cluster`. */
function laidOf(g: Geometry, cluster: number): Laid {
  const p = g.attributes.position;
  const corners = Array.from({ length: 6 }, (_, k) => new Vec3().fromBufferAttribute(p, k * SHAFT_POINTS.side));
  const foot = corners.reduce((sum, c) => sum.add(c), new Vec3()).multiplyScalar(1 / 6);
  const way = new Vec3().fromBufferAttribute(p, SHAFT_POINTS.tip).sub(foot);
  const reach = corners.reduce((sum, c) => sum + c.distanceTo(foot), 0) / 6;
  return {
    from: foot.clone().addScaledVector(way, APART.from),
    to: foot.clone().addScaledVector(way, APART.to),
    radius: reach * APART.radius,
    cluster,
  };
}

/** The least distance between the middles of `a` and `b` (m). */
function middlesApart(a: Laid, b: Laid): number {
  const d1 = a.to.clone().sub(a.from), d2 = b.to.clone().sub(b.from), r = a.from.clone().sub(b.from);
  const aa = d1.dot(d1), ee = d2.dot(d2), f = d2.dot(r), c = d1.dot(r), bb = d1.dot(d2), denom = aa * ee - bb * bb;
  let s = denom > 1e-12 ? Math.min(1, Math.max(0, (bb * f - c * ee) / denom)) : 0;
  let t = (bb * s + f) / ee;
  if (t < 0 || t > 1) {
    t = Math.min(1, Math.max(0, t));
    s = Math.min(1, Math.max(0, (bb * t - c) / aa));
  }
  return a.from.clone().addScaledVector(d1, s).distanceTo(b.from.clone().addScaledVector(d2, t));
}

/** Whether shaft `shaft` crosses a shaft of another cluster laid before it, or runs into what `blocked` says. */
function inTheWay(shaft: Laid, blocked?: Blocked): boolean {
  if (LAID.some((other) => other.cluster !== shaft.cluster
    && middlesApart(shaft, other) < shaft.radius + other.radius)) return true;
  if (!blocked) return false;
  for (let k = 0; k <= APART.along; k++) {
    if (blocked(shaft.from.clone().lerp(shaft.to, k / APART.along))) return true;
  }
  return false;
}

/** What a cluster is made of, in its own frame or laid where it grows: its shafts and its rock. */
export interface CrystalParts { shafts: Geometry[]; rock: Geometry[] }

/** How far inside the rock it grows from a point is (m; out of it, less than 0), as drawn: what roots a shaft. */
export type Ground = (p: Vec3) => number;

/** where a shaft's foot starts in its cluster's frame (a share of the cluster's size under 0: in its rock's heart,
 *  never at its skin); how deep in its ground each corner of a shaft's foot is sunk (m: the ground is read off the
 *  drawn facets, `gridGround`, so a hair past them; 25 cm, as the smooth shape needed, buried most small shafts and
 *  they were left out); the furthest a shaft is pushed back to reach it, as a share of its length; the least of it
 *  left out of the rock; the points read along it; how near the rock a point along it may come once out (m) */
const ROOT = { foot: 0.12, sunk: 0.1, push: 0.6, shown: 0.35, along: 24, clear: 0.04 } as const;

/** The points of one shaft (`shaft`: six sides of nine, a side's first point a corner of its foot, its last the
 *  tip): where to read its foot and tip in a laid geometry. */
const SHAFT_POINTS = { side: 9, tip: 8 } as const;

/**
 * Shaft `g`, as laid, pushed back along itself until every corner of its foot is `ROOT.sunk` m inside `ground`, or
 * null where it can't be (pushed further than `ROOT.push` of it, or less than `ROOT.shown` of it left out) or where
 * past where it comes out it runs into rock again (a shaft leaning across a tower's curve stabbed into it). From
 * Kenneth's round 17, "Some crystals appear to be floating still": a tower's face clusters' shafts stood on a plane
 * square to their way out, tilted up off the face and flat across its curve, their feet in the air before it.
 */
function rooted(g: Geometry, ground: Ground): Geometry | null {
  const p = g.attributes.position;
  const corners = Array.from({ length: 6 }, (_, k) => new Vec3().fromBufferAttribute(p, k * SHAFT_POINTS.side));
  const tip = new Vec3().fromBufferAttribute(p, SHAFT_POINTS.tip);
  const foot = corners.reduce((sum, c) => sum.add(c), new Vec3()).multiplyScalar(1 / 6);
  const long = tip.distanceTo(foot), way = tip.clone().sub(foot).normalize();
  // (how far back it goes: the least that sinks its shallowest corner)
  let back = 0;
  for (const corner of corners) {
    let step = 0;
    // (stepped by how far short it is, the ground read as a distance: never less than 2 cm)
    for (let short = ROOT.sunk - ground(corner); short > 0 && step <= long * ROOT.push;) {
      step += Math.max(0.02, short * 0.7);
      short = ROOT.sunk - ground(corner.clone().addScaledVector(way, -step));
    }
    back = Math.max(back, step);
  }
  if (back > long * ROOT.push) return null;
  // (every corner sunk as far back as the deepest needs: a shaft leaning out near a tower's narrow top, pushed back
  // for one corner, took another out of its side)
  if (corners.some((corner) => ground(corner.clone().addScaledVector(way, -back)) < ROOT.sunk)) return null;
  // (along it from its foot, as pushed: out of the rock once, and never in again)
  let out = -1;
  for (let k = 1; k <= ROOT.along; k++) {
    const f = k / ROOT.along, inside = ground(foot.clone().addScaledVector(way, f * long - back)) > -ROOT.clear;
    if (out < 0 && !inside) out = f;
    if (out >= 0 && inside) return null;
  }
  if (out < 0 || 1 - out < ROOT.shown) return null;
  return back ? g.translate(-way.x * back, -way.y * back, -way.z * back) : g;
}

/** The rock a cluster grows out of as drawn: its meshes' geometries in the room's frame, and whether they're a solid's
 *  skin (a tower, the island: the rock inside them) or a shell round the air (the cavern's walls and roof). */
export interface DrawnGround { geometries: Geometry[]; shell: boolean }

/** A cluster as grown: its kind, its shafts and its rock as laid, and the rock it grows out of as drawn. */
export interface Grown {
  kind: string;
  shafts: Geometry[];
  rock: Geometry | null;
  ground: DrawnGround | null;
  /** what its shafts were rooted by, if anything (a check names where it and the drawn rock disagree) */
  rootedBy: Ground | null;
}

/** Every cluster grown since the room was last built (dev builds alone): `lab trials` tests each shaft's foot against
 *  its own rock and the rock it grows out of as drawn, not as `Ground` reads it. */
export const CRYSTALS_GROWN: Grown[] = [];

/** what the clusters grown next are of, for `CRYSTALS_GROWN` */
let growing: { kind: string; ground: DrawnGround | null } = { kind: 'crystals', ground: null };

/** The clusters grown next are of `kind`, out of `ground` as drawn (dev builds record them: `CRYSTALS_GROWN`). */
export function growsOn(kind: string, ground: DrawnGround | null): void {
  growing = { kind, ground };
}

/** A cluster `size` m across, its rock at its foot sunk below 0 and its shafts growing up (+y) out of it, the largest
 *  leaning least; `rock` false leaves its rock off (one grown out of a cliff's own rock); `spread` how far round its
 *  heart its lesser shafts stand (a share of its own: a tower's crown spreads no wider than the tower's top). Into
 *  `into`, laid by `at`; `ground` the rock it grows out of, if it's read (`rooted`): each shaft is sunk into it, or
 *  left out. A shaft crossing one another cluster laid, or running into what `blocked` says, is left out too. */
export function crystalCluster(seed: number, size: number, rng: () => number, into: CrystalParts, at: Mat4,
  rock = true, spread = 1, ground?: Ground, blocked?: Blocked): void {
  const tint = Math.floor(rng() * TINTS.length);
  const glass = [0.05 + rng() * 0.04, 0.12 + rng() * 0.06, 0.16 + rng() * 0.06];
  const parts: Geometry[] = [];
  const grow = (thick: number, long: number, x: number, z: number, lean: number, own: number): void => {
    const g = shaft(thick, long, own, glass, rng);
    const turn = new Quat().setFromAxisAngle(new Vec3(Math.cos(Math.atan2(x, z)), 0, -Math.sin(Math.atan2(x, z))), lean);
    g.applyMatrix4(new Mat4().compose(new Vec3(x, -size * ROOT.foot, z), turn, new Vec3(1, 1, 1)));
    g.rotateY(rng() * 0.3);
    parts.push(g);
  };
  // (its heart: one long, thick shaft, leaning a little; then a few lesser, leaning apart; then small ones at their feet,
  // some of another tint, as a cluster grows)
  grow(size * (0.3 + rng() * 0.1), size * (1.1 + rng() * 0.5), 0, 0, (rng() - 0.5) * 0.24, tint);
  const lesser = 3 + Math.floor(rng() * 3);
  for (let k = 0; k < lesser; k++) {
    const a = (k / lesser) * TAU + rng() * 0.8, r = size * (0.14 + rng() * 0.2) * spread;
    grow(size * (0.15 + rng() * 0.1), size * (0.5 + rng() * 0.5), Math.sin(a) * r, Math.cos(a) * r,
      0.18 + rng() * 0.32, rng() < 0.75 ? tint : Math.floor(rng() * TINTS.length));
  }
  const small = 4 + Math.floor(rng() * 5);
  for (let k = 0; k < small; k++) {
    const a = rng() * TAU, r = size * (0.25 + rng() * 0.3) * spread;
    grow(size * (0.07 + rng() * 0.05), size * (0.16 + rng() * 0.22), Math.sin(a) * r, Math.cos(a) * r,
      0.3 + rng() * 0.45, rng() < 0.6 ? tint : Math.floor(rng() * TINTS.length));
  }
  const shafts: Geometry[] = [], cluster = clusters++;
  for (const g of parts) {
    const laid = g.applyMatrix4(at), kept = ground ? rooted(laid, ground) : laid;
    if (!kept) continue;
    const apart = laidOf(kept, cluster);
    if (inTheWay(apart, blocked)) continue;
    LAID.push(apart);
    shafts.push(kept);
  }
  into.shafts.push(...shafts);
  const lump = rock ? base(seed, size).applyMatrix4(at) : null;
  if (lump) into.rock.push(lump);
  if (import.meta.env.DEV) CRYSTALS_GROWN.push({ ...growing, shafts, rock: lump, rootedBy: ground ?? null });
}

/** The matrix laying a cluster at `p` growing out along `out` (one long), turned `spin` about it. */
export function growingFrom(p: Vec3, out: Vec3, spin: number): Mat4 {
  const turn = new Quat().setFromUnitVectors(new Vec3(0, 1, 0), out);
  turn.multiply(new Quat().setFromAxisAngle(new Vec3(0, 1, 0), spin));
  return new Mat4().compose(p, turn, new Vec3(1, 1, 1));
}
