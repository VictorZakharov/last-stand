// The stone chamber's floor (world/houses/trials.ts): old flagstones laid over the island's rock long ago and broken
// since, each an irregular slab of its own (the cells round points scattered over the island), a few centimetres apart,
// tilted a little, some cracked in two, some with a corner broken off, some gone and the rock showing where they lay.
// Each slab's edge is ragged and worn round (a bevel), its middle worn lower and paler where feet went, its edges
// dirtied; grit lies in the gaps between them; round the altar a ring of curved slabs is laid in two bands, a groove cut
// between them (Kenneth's round 5: the floor "needs uneven edges, height variation, worn texture, grit in gaps, a carved
// ring near the dais"). Each slab its own grey, every face flat-shaded as split stone is; one geometry, one draw. Their
// tops stand within 4 cm of the floor's height, so a hero's feet stand on them as on the flat floor.
import { floats, Geometry } from '../../engine/api/index.ts';
import { mulberry, TAU } from '../../util';
import { valueNoise3 } from '../../core/patterns';
import { STONE } from '../../data/houses/trials';
import { guardReach } from './shape';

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

/** `poly` with each edge broken into three, its points pushed in and out across it by up to `by` (m): a ragged edge. */
function ragged(poly: Point[], by: number, rng: () => number): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    out.push(a);
    if (l < 0.25) continue;
    for (const t of [0.33 + (rng() - 0.5) * 0.1, 0.67 + (rng() - 0.5) * 0.1]) {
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

/** The broken flagstones over the island and the carved ring round the altar, one geometry. */
export function brokenFlags(keptOff: readonly KeptOff[] = []): Geometry {
  const rng = mulberry(4471);
  const sites: { x: number; z: number; laid: boolean }[] = [];
  const span = Math.ceil(20 / STEP);
  for (let gz = -span; gz <= span; gz++) {
    for (let gx = -span; gx <= span; gx++) {
      // (each row half a step along from the last, as a mason lays them)
      const x = (gx + (gz % 2 ? 0.5 : 0) + (rng() - 0.5) * 0.95) * STEP, z = (gz + (rng() - 0.5) * 0.95) * STEP;
      const inside = Math.hypot(x, z) < guardReach(Math.atan2(x, z)) + 0.3;
      sites.push({ x, z, laid: inside && Math.hypot(x - STONE.x, z - STONE.z) > CLEAR + 0.3 && rng() > GONE });
    }
  }
  const pos: number[] = [], colour: number[] = [], uv: number[] = [];
  const put = (x: number, h: number, z: number, c: number[], shade: number): void => {
    pos.push(x, h, z);
    // (dirt in its pores: the worn floor's own blotches over every slab)
    const dirt = 0.85 + 0.3 * valueNoise3(x * 1.7, 0.3, z * 1.7, 4472);
    colour.push(c[0] * shade * dirt, c[1] * shade * dirt, c[2] * shade * dirt);
    uv.push(x * 0.5, z * 0.5 + h);
  };
  /** one slab: its top worn down at its middle and round at its edge (a bevel), its sides down into the rock */
  const slab = (outline: Point[], rough: number, carved = false): void => {
    if (outline.length < 3) return;
    const edge = wound(rough > 0 ? ragged(outline, rough, rng) : outline);
    const top = shrink(edge, BEVEL), [cx, cz] = middle(edge);
    const sx = (rng() - 0.5) * 2 * TILT, sz = (rng() - 0.5) * 2 * TILT;
    const lift = RISE * 0.4 + rng() * RISE * 0.5;
    const y = (x: number, z: number): number => Math.min(RISE, Math.max(0.006, lift + sx * (x - cx) + sz * (z - cz)));
    // (old stone, worn and dirtied: greys from dark to middling, some a little warm, some a little green; the ring's
    // dressed stone paler and even)
    const grey = carved ? 0.2 + rng() * 0.04 : 0.13 + rng() * rng() * 0.17;
    const warm = (rng() - 0.4) * 0.04, moss = rng() < 0.2 ? 0.015 : 0;
    const c = [grey + warm, grey + warm * 0.4 + moss, grey * 0.97];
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
      if (rng() < 0.5) {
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
    let poly: Point[] = [[site.x - STEP * 1.6, site.z - STEP * 1.6], [site.x + STEP * 1.6, site.z - STEP * 1.6],
      [site.x + STEP * 1.6, site.z + STEP * 1.6], [site.x - STEP * 1.6, site.z + STEP * 1.6]];
    for (const other of sites) {
      if (other === site || Math.abs(other.x - site.x) > STEP * 2.6 || Math.abs(other.z - site.z) > STEP * 2.6) continue;
      poly = clip(poly, [(site.x + other.x) / 2, (site.z + other.z) / 2], [other.x - site.x, other.z - site.z]);
    }
    // (kept off the ring: cut square to the way out from the stone)
    const ox = site.x - STONE.x, oz = site.z - STONE.z, od = Math.hypot(ox, oz) || 1;
    poly = clip(poly, [STONE.x + (ox / od) * CLEAR, STONE.z + (oz / od) * CLEAR], [-ox / od, -oz / od]);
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
  return g;
}
