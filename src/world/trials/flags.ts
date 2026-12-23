// The stone chamber's floor (world/houses/trials.ts): old flagstones laid over the island's rock long ago and broken
// since, each an irregular slab of its own (the cells round points scattered over the island), a few centimetres apart,
// tilted a little, some cracked in two, some with a corner broken off, some gone and the rock showing where they lay.
// Each slab's edge is ragged and worn round (a bevel), its middle worn lower and paler where feet went, its edges
// dirtied; grit lies in the gaps between them; round the altar a ring of curved slabs is laid in two bands, a groove cut
// between them (Kenneth's round 5: the floor "needs uneven edges, height variation, worn texture, grit in gaps, a carved
// ring near the dais"). Through them run the order's own ways, dressed and fitted (`paving.ts`, a `FloorPlan`): rings
// about the stone and straight ways out from it, bordered, the old flags cut to their edges, so the floor leads to what
// matters instead of lying one pattern from rim to rim. Each slab its own grey, every face flat-shaded as split stone
// is; one geometry, one draw. Their tops stand within 4 cm of the floor's height, so a hero's feet stand on them as on the flat floor.
import { floats, Geometry } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { valueNoise3 } from '../../core/patterns';
import { STONE } from '../../data/houses/trials';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { TRIAL_ARENA } from '../../data/sunkenTrials';
import { guardReach } from './shape';
import { emptyFloor, floorLaid, layRing, layWay, type PaverCourse } from './paving';

/** how far from the stone the flags are laid plain (m: the Deep's outskirts) */
const PLAIN_PAST = 21;
/** the slabs' spacing (m), how far apart their edges stand (m), how thick they are (m) */
const STEP = 1.2, GAP = 0.07, THICK = 0.1;
/** how many of them are gone, cracked across, and broken at a corner */
const GONE = 0.13, CRACKED = 0.32, CHIPPED = 0.45;
/** a slab's tilt (its rise across a metre at most) and its top's height above the floor's at most (m) */
const TILT = 0.02, RISE = 0.03;
/** its worn edge: how far in the bevel runs (m) and how far its edge falls (m); how far its middle is worn down (m);
 *  how far its edge wanders in and out of the cell's line (m) */
const BEVEL = 0.04, FALL = 0.014, WORN = 0.008, RAGGED = 0.035;
/** the carved ring round the altar: its two bands' radii (m), the groove between them, and its slabs round */
export const RING = { inner: [2.45, 2.86] as const, outer: [2.95, 3.45] as const, slabs: [14, 18] as const };
/** how far round the stone the flagstones keep off (m): the ring is laid there */
const CLEAR = RING.outer[1] + GAP;

type Point = [number, number];

/** A round of the floor the flagstones keep off (x, z and its reach, m): a shrine's floor in the Guardian's Deep, laid
 *  there whole (`shrineFloors` in ruins.ts). Laid under it, the slabs stood up to 4.5 cm through its floor and its
 *  carved rings (`lab runes`, Kenneth's round 17). */
export interface KeptOff { x: number; z: number; r: number }

/** The dressed ways laid through the old flags, all about the Waking Stone (m, rad: 0 toward +z): rings from `r0` to
 *  `r1` out, their slabs `long` round and `shade` times the ways' tone; and straight ways `wide` across, from `near` to
 *  `far` out. */
export interface FloorPlan {
  rings: readonly { r0: number; r1: number; long: number; shade: number }[];
  ways: readonly { toward: number; near: number; far: number; wide: number; across: number }[];
}

/** the rings about the altar, past the carved one: a course of slabs between two narrow borders */
const ROUND_ALTAR = [{ r0: 3.5, r1: 3.72, long: 0.6, shade: 1.24 }, { r0: 3.72, r1: 4.6, long: 0.95, shade: 0.98 },
  { r0: 4.6, r1: 4.82, long: 0.6, shade: 1.24 }] as const;

/** The chamber's: the rings, the way in from the tunnel's mouth up to the stone, and one to each Warden's foot. */
export const CHAMBER_FLOOR: FloorPlan = {
  rings: ROUND_ALTAR,
  ways: [{ toward: 0, near: 4.84, far: 18.6, wide: 3.1, across: 3 },
    ...[Math.PI - 0.62, Math.PI + 0.62].map((toward) => ({ toward, near: 4.84, far: 11.2, wide: 1.9, across: 2 }))],
};

/** The Deep's: the rings, a broad ring the columns stand on, one that edges the fight's floor, a way in from where he's
 *  set down, and one to each shrine. */
export const DEEP_FLOOR: FloorPlan = {
  rings: [...ROUND_ALTAR, { r0: 9.95, r1: 10.2, long: 0.8, shade: 1.24 }, { r0: 10.2, r1: 11.05, long: 1.15, shade: 0.94 },
    { r0: 11.05, r1: 11.9, long: 1.15, shade: 1.02 }, { r0: 11.9, r1: 12.15, long: 0.8, shade: 1.24 },
    { r0: 19.0, r1: 19.25, long: 0.9, shade: 1.24 }, { r0: 19.25, r1: 20.1, long: 1.3, shade: 0.96 }, { r0: 20.1, r1: 20.35, long: 0.9, shade: 1.24 }],
  ways: [{ toward: 0, near: 4.84, far: 9.93, wide: 3.3, across: 3 }, { toward: 0, near: 12.17, far: 18.98, wide: 3.3, across: 3 },
    { toward: 0, near: 20.37, far: 25.4, wide: 3.3, across: 3 },
    ...[...TRIAL_ARENA.sentinels, TRIAL_ARENA.deepstone].flatMap((toward) => [
      { toward, near: 4.84, far: 9.93, wide: 1.9, across: 2 }, { toward, near: 12.17, far: toward === TRIAL_ARENA.deepstone ? 12.3 : 14.0, wide: 1.9, across: 2 }])],
};
/** how the ways are laid: their tone (a grey: what the flags' material takes), joints and height (m), what's lost */
const WAYS: PaverCourse = { seed: 4500, tone: 0.205, moss: 0.28, joint: 0.03, top: 0.03, gone: 0.05, cracked: 0.2, warm: 0.05 };
/** the least height the old flags' tops keep under the ways' (m): they've sunk where the ways were laid to last */
const SUNKEN = 0.012;

/** How far (x, z) stands outside each of `plan`'s ways and rings, the line it's cut by there (`at`, `out` of the way):
 *  null inside one. */
function cutsRound(plan: FloorPlan, x: number, z: number): { at: Point; out: Point }[] | null {
  const dx = x - STONE.x, dz = z - STONE.z, d = Math.hypot(dx, dz) || 1, cuts: { at: Point; out: Point }[] = [];
  const near = STEP * 2, half = GAP / 2;
  for (const { r0, r1 } of plan.rings) {
    if (d > r0 && d < r1) return null;
    if (d >= r1 && d < r1 + near) cuts.push({ at: [STONE.x + (dx / d) * (r1 + half), STONE.z + (dz / d) * (r1 + half)], out: [dx / d, dz / d] });
    if (d <= r0 && d > r0 - near) cuts.push({ at: [STONE.x + (dx / d) * (r0 - half), STONE.z + (dz / d) * (r0 - half)], out: [-dx / d, -dz / d] });
  }
  for (const way of plan.ways) {
    const s = Math.sin(way.toward), c = Math.cos(way.toward), v = dx * s + dz * c, u = dx * c - dz * s, w = way.wide / 2;
    const side = Math.abs(u) - w, end = Math.max(way.near - v, v - way.far);
    if (side < 0 && end < 0) return null;
    if (side > near || end > near) continue;
    // (cut by whichever of its lines the point stands farther past: a line between it and the whole way)
    const place = (pu: number, pv: number): Point => [STONE.x + c * pu + s * pv, STONE.z - s * pu + c * pv];
    if (side >= end) cuts.push({ at: place(Math.sign(u) * (w + half), v), out: [c * Math.sign(u), -s * Math.sign(u)] });
    else {
      const far = v > way.far;
      cuts.push({ at: place(u, far ? way.far + half : way.near - half), out: far ? [s, c] : [-s, -c] });
    }
  }
  return cuts;
}

/** The ways of `plan` laid, clear of `keptOff` and kept inside the guard. */
function dressedWays(plan: FloorPlan, keptOff: readonly KeptOff[]): Geometry {
  const floor = emptyFloor(), at = [STONE.x, STONE.z] as const;
  const allow = (x: number, z: number): boolean => Math.hypot(x, z) < guardReach(Math.atan2(x, z)) + 0.4
    && !keptOff.some((off) => Math.hypot(x - off.x, z - off.z) < off.r + 0.25);
  plan.rings.forEach((ring, k) => layRing(floor, { ...WAYS, seed: WAYS.seed + k }, at, ring.r0, ring.r1, ring.long, { shade: ring.shade, allow }));
  plan.ways.forEach((way, k) => layWay(floor, { ...WAYS, seed: WAYS.seed + 40 + k }, at, way.toward, way.near, way.far, way.wide,
    { deep: 0.95, across: way.across, border: 0.26, allow }));
  return floorLaid(floor);
}

/** `poly` cut by the line through `at` across `normal`: the side `normal` points away from kept. */
function clip(poly: Point[], at: Point, normal: Point): Point[] {
  const side = (p: Point): number => (p[0] - at[0]) * normal[0] + (p[1] - at[1]) * normal[1];
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
    if (sa <= 0) out.push(a);
    if ((sa < 0) !== (sb < 0) && sa !== sb) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** the middle of `poly`'s points */
function middle(poly: Point[]): Point {
  return [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
}

/** `poly` drawn in toward its middle by `by` (m). */
function shrink(poly: Point[], by: number): Point[] {
  const [cx, cz] = middle(poly);
  return poly.map(([x, z]) => {
    const d = Math.hypot(x - cx, z - cz), k = d > by * 2 ? 1 - by / d : 0.5;
    return [cx + (x - cx) * k, cz + (z - cz) * k];
  });
}

/** `poly` with extra chips only on long edges, its points pushed in and out across it by up to `by` (m): a ragged edge. */
function ragged(poly: Point[], by: number, rng: () => number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    out.push(a);
    // Short fragments already have a chipped outline. Each extra notch costs five faces including the bevel.
    if (l < 0.55) continue;
    const cuts = l > 1.15 ? 2 : 1;
    for (let j = 1; j <= cuts; j++) {
      const t = j / (cuts + 1) + (rng() - 0.5) * 0.24;
      const off = (rng() - 0.5) * 2 * by;
      out.push([a[0] + dx * t + (dz / l) * off, a[1] + dz * t - (dx / l) * off]);
    }
  }
  return out;
}

/** `poly` wound as every slab is (its area positive over x and z), so its top faces up. */
function wound(poly: Point[]): Point[] {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area < 0 ? poly.reverse() : poly;
}

/** The broken flagstones over the island, the ways of `plan` through them and the carved ring round the altar, one
 *  geometry. */
export function brokenFlags(keptOff: readonly KeptOff[] = [], plan: FloorPlan = CHAMBER_FLOOR): Geometry {
  const rng = mulberry(4471);
  const sites: { x: number; z: number; laid: boolean }[] = [];
  // (out to the rim whatever the island's size: at a set 20 m the Deep's paving ended in a straight edge across its floor)
  let widest = 0;
  for (let a = 0; a < TAU; a += 0.05) widest = Math.max(widest, guardReach(a));
  const span = Math.ceil((widest + 1) / STEP);
  for (let gz = -span; gz <= span; gz++) {
    for (let gx = -span; gx <= span; gx++) {
      // (each row half a step along from the last, as a mason lays them)
      const x = (gx + (gz % 2 ? 0.5 : 0) + (rng() - 0.5) * 0.95) * STEP, z = (gz + (rng() - 0.5) * 0.95) * STEP;
      const inside = Math.hypot(x, z) < guardReach(Math.atan2(x, z)) + 0.3;
      sites.push({ x, z, laid: inside && Math.hypot(x - STONE.x, z - STONE.z) > CLEAR + 0.3 && rng() > GONE });
    }
  }
  const pos: number[] = [], colour: number[] = [], uv: number[] = [];
  /** one slab: its top worn down at its middle and round at its edge (a bevel), its sides down into the rock */
  const slab = (outline: Point[], rough: number, carved = false): void => {
    if (outline.length < 3) return;
    // (past the fight's floor, by the rim, no eye comes near: a plain edge and no grit there)
    const [ox, oz] = middle(outline), plain = Math.hypot(ox - STONE.x, oz - STONE.z) > PLAIN_PAST;
    const edge = wound(rough > 0 && !plain ? ragged(outline, rough, rng) : outline);
    const top = shrink(edge, BEVEL), [cx, cz] = middle(edge);
    const sx = (rng() - 0.5) * 2 * TILT, sz = (rng() - 0.5) * 2 * TILT;
    const lift = RISE * 0.4 + rng() * RISE * 0.5;
    const y = (x: number, z: number): number => Math.min(carved ? RISE : RISE - SUNKEN, Math.max(0.006, lift + sx * (x - cx) + sz * (z - cz)));
    // (old stone, worn and dirtied: greys from dark to middling, some a little warm, some a little green; the ring's
    // dressed stone paler and even)
    const grey = carved ? 0.2 + rng() * 0.04 : 0.13 + rng() * rng() * 0.17;
    const warm = (rng() - 0.4) * 0.04, moss = rng() < 0.2 ? 0.015 : 0;
    const c = [grey + warm, grey + warm * 0.4 + moss, grey * 0.97];
    // The slabs were quarried separately. Turn their grain independently without consuming
    // the random stream that sets their outline, wear and height.
    const grain = carved ? Math.atan2(cz - STONE.z, cx - STONE.x) : TAU * valueNoise3(cx, 0.3, cz, 4473);
    const co = Math.cos(grain) * 0.5, si = Math.sin(grain) * 0.5;
    const put = (x: number, h: number, z: number, c: number[], shade: number): void => {
      pos.push(x, h, z);
      const dirt = 0.85 + 0.3 * valueNoise3(x * 1.7, 0.3, z * 1.7, 4472);
      colour.push(c[0] * shade * dirt, c[1] * shade * dirt, c[2] * shade * dirt);
      uv.push(x * co + z * si, z * co - x * si + h);
    };
    const mid = y(cx, cz) - WORN;
    for (let i = 0; i < top.length; i++) {
      const j = (i + 1) % top.length, [ax, az] = top[i], [bx, bz] = top[j], [oax, oaz] = edge[i], [obx, obz] = edge[j];
      // (its worn middle, paler where feet polished it)
      put(cx, mid, cz, c, 1.15);
      put(bx, y(bx, bz), bz, c, 1);
      put(ax, y(ax, az), az, c, 1);
      // (its bevel, falling to its edge, dirtied)
      const ya = y(ax, az), yb = y(bx, bz), ea = y(oax, oaz) - FALL, eb = y(obx, obz) - FALL;
      put(ax, ya, az, c, 1); put(obx, eb, obz, c, 0.72); put(oax, ea, oaz, c, 0.72);
      put(ax, ya, az, c, 1); put(bx, yb, bz, c, 1); put(obx, eb, obz, c, 0.72);
      // (its side, darker, down into the rock)
      const low = -THICK;
      put(oax, ea, oaz, c, 0.6); put(obx, eb, obz, c, 0.6); put(obx, low, obz, c, 0.4);
      put(oax, ea, oaz, c, 0.6); put(obx, low, obz, c, 0.4); put(oax, low, oaz, c, 0.4);
      // (grit in the gap beside it: a chip or two of loose stone lying in the dark)
      if (rng() < 0.5 && !plain) {
        const ex = obx - oax, ez = obz - oaz, l = Math.hypot(ex, ez) || 1, t = rng(), out = GAP * (0.3 + rng() * 0.4);
        const gx = oax + ex * t + (ez / l) * out, gz = oaz + ez * t - (ex / l) * out, s = 0.012 + rng() * 0.02, k = rng() * TAU;
        const g = 0.08 + rng() * 0.06, gc = [g * 1.05, g, g * 0.92], gy = 0.004 + rng() * 0.006;
        const at = (turn: number): [number, number] => [gx + Math.sin(k + turn) * s, gz + Math.cos(k + turn) * s];
        for (const [px, pz] of [at(0), at(TAU / 3), at((2 * TAU) / 3)]) put(px, gy, pz, gc, 1);
      }
    }
  };
  for (const site of sites) {
    if (!site.laid || keptOff.some((off) => Math.hypot(site.x - off.x, site.z - off.z) < off.r)) continue;
    const cuts = cutsRound(plan, site.x, site.z);
    if (!cuts) continue;
    let poly: Point[] = [[site.x - STEP * 1.6, site.z - STEP * 1.6], [site.x + STEP * 1.6, site.z - STEP * 1.6],
      [site.x + STEP * 1.6, site.z + STEP * 1.6], [site.x - STEP * 1.6, site.z + STEP * 1.6]];
    for (const other of sites) {
      if (other === site || Math.abs(other.x - site.x) > STEP * 2.6 || Math.abs(other.z - site.z) > STEP * 2.6) continue;
      poly = clip(poly, [(site.x + other.x) / 2, (site.z + other.z) / 2], [other.x - site.x, other.z - site.z]);
    }
    // (kept off the ring: cut square to the way out from the stone)
    const ox = site.x - STONE.x, oz = site.z - STONE.z, od = Math.hypot(ox, oz) || 1;
    poly = clip(poly, [STONE.x + (ox / od) * CLEAR, STONE.z + (oz / od) * CLEAR], [-ox / od, -oz / od]);
    // (kept off the ways laid through them)
    for (const cut of cuts) poly = clip(poly, cut.at, [-cut.out[0], -cut.out[1]]);
    // (kept off each round kept off: cut square to the way out from its middle)
    for (const off of keptOff) {
      const sx = site.x - off.x, sz = site.z - off.z, sd = Math.hypot(sx, sz) || 1;
      if (sd < off.r + STEP * 2) poly = clip(poly, [off.x + (sx / sd) * off.r, off.z + (sz / sd) * off.r], [-sx / sd, -sz / sd]);
    }
    // (kept inside the guard: past it the island's own broken rock is the floor)
    poly = poly.filter(([x, z]) => Math.hypot(x, z) < guardReach(Math.atan2(x, z)) + 0.5);
    if (rng() < CHIPPED && poly.length > 3) {
      const k = Math.floor(rng() * poly.length), [px, pz] = poly[k], cut = 0.25 + rng() * 0.25;
      poly = clip(poly, [px + (site.x - px) * cut, pz + (site.z - pz) * cut], [px - site.x, pz - site.z]);
    }
    poly = shrink(poly, GAP / 2);
    if (rng() < CRACKED) {
      const turn = rng() * Math.PI, n: Point = [Math.cos(turn), Math.sin(turn)];
      const at: Point = [site.x + n[0] * GAP, site.z + n[1] * GAP], back: Point = [site.x - n[0] * GAP, site.z - n[1] * GAP];
      slab(clip(poly, at, [-n[0], -n[1]]), RAGGED);
      slab(clip(poly, back, n), RAGGED);
    } else slab(poly, RAGGED);
  }
  // --- the carved ring round the altar: two bands of curved slabs, the groove between them, worn but square-cut ---
  for (const [band, [r0, r1]] of [RING.inner, RING.outer].entries()) {
    const count = RING.slabs[band], turn = band * 0.11;
    for (let k = 0; k < count; k++) {
      const a0 = turn + (k / count) * TAU + GAP / 2 / r1, a1 = turn + ((k + 1) / count) * TAU - GAP / 2 / r1;
      const arc: Point[] = [];
      for (let s = 0; s <= 4; s++) {
        const a = a0 + (a1 - a0) * (s / 4);
        arc.push([STONE.x + Math.sin(a) * r0, STONE.z + Math.cos(a) * r0]);
      }
      for (let s = 4; s >= 0; s--) {
        const a = a0 + (a1 - a0) * (s / 4);
        arc.push([STONE.x + Math.sin(a) * r1, STONE.z + Math.cos(a) * r1]);
      }
      slab(arc, 0.006, true);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.computeVertexNormals();
  return mergeGeometries([g, dressedWays(plan, keptOff)]);
}
