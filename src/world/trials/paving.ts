// Fitted paving, as the Wardens' order laid it: courses of dressed slabs in rings round what matters (the head of the
// sunken stair, the Waking Stone, the ring the Trial is fought in) and in straight ways up to it, their joints narrow,
// their arrises worn round, one here and there cracked across, sunk or gone. Each slab is a prism with a bevelled top,
// its colours in its vertices as shares of the material's own (`orderStone.ts`), box-mapped in metres. Level and low:
// from play, slabs standing a hand proud of the ground read as stones in the way.
import type { Geometry } from '../../engine/api/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { mulberry, TAU } from '../../util';
import { soup } from './orderStone';

export type FloorSpot = readonly [x: number, z: number];

/** A floor being laid: its triangles' corners and colours. */
export interface Floor { pos: number[]; colour: number[] }
export const emptyFloor = (): Floor => ({ pos: [], colour: [] });
/** The floor laid, as one geometry. */
export const floorLaid = (floor: Floor): Geometry => soup(floor.pos, floor.colour);

/** How a slab lies: its top's height (m), its colour, its thickness and bevel (m), how it leans (its rise across a
 *  metre each way), how mossy its edge is. */
export interface SlabLook {
  top: number; tint: readonly number[]; thick?: number; bevel?: number; lean?: readonly [number, number]; moss?: number;
}

const area = (poly: readonly FloorSpot[]): number => poly.reduce((sum, a, i) => {
  const b = poly[(i + 1) % poly.length];
  return sum + a[0] * b[1] - b[0] * a[1];
}, 0);

/** One slab of outline `poly` laid into `floor`. */
export function layPaver(floor: Floor, poly: readonly FloorSpot[], look: SlabLook): void {
  if (poly.length < 3 || Math.abs(area(poly)) < 0.004) return;
  // (wound so its top faces up)
  const edge = area(poly) > 0 ? [...poly].reverse() : [...poly];
  const cx = edge.reduce((s, p) => s + p[0], 0) / edge.length, cz = edge.reduce((s, p) => s + p[1], 0) / edge.length;
  const { top, tint, thick = 0.1, bevel = 0.022, lean = [0, 0], moss = 0.5 } = look;
  const height = (x: number, z: number): number => top + (x - cx) * lean[0] + (z - cz) * lean[1];
  const put = (x: number, y: number, z: number, shade: number, green: number): void => {
    floor.pos.push(x, y, z);
    const dirt = shade * (0.8 + 0.36 * valueNoise3(x * 1.6, 0.4, z * 1.6, 4481)) * (0.92 + 0.16 * valueNoise3(x * 11, 0.9, z * 11, 4482));
    const g = Math.min(0.85, green * Math.max(0, valueNoise3(x * 1.9, 0.2, z * 1.9, 4483) - 0.42) * 3.4);
    const k = tint[0] * (1 - g) + tint[0] * 0.42 * g, m = tint[1] * (1 - g) + tint[1] * 0.6 * g, b = tint[2] * (1 - g) + tint[2] * 0.24 * g;
    floor.colour.push(k * dirt, m * dirt, b * dirt);
  };
  // (its top inside the bevel: each corner drawn in toward the middle by the bevel)
  const inner = edge.map(([x, z]): FloorSpot => {
    const d = Math.hypot(x - cx, z - cz) || 1, k = Math.max(0.6, 1 - (bevel * 1.35) / d);
    return [cx + (x - cx) * k, cz + (z - cz) * k];
  });
  const mid = height(cx, cz) - 0.004;
  for (let i = 0; i < edge.length; i++) {
    const j = (i + 1) % edge.length, [ax, az] = edge[i], [bx, bz] = edge[j], [iax, iaz] = inner[i], [ibx, ibz] = inner[j];
    const ha = height(ax, az), hb = height(bx, bz), fall = bevel * 0.55;
    put(cx, mid, cz, 1.1, moss * 0.25); put(iax, ha, iaz, 1, moss * 0.6); put(ibx, hb, ibz, 1, moss * 0.6);
    put(iax, ha, iaz, 0.95, moss); put(ax, ha - fall, az, 0.66, moss); put(bx, hb - fall, bz, 0.66, moss);
    put(iax, ha, iaz, 0.95, moss); put(bx, hb - fall, bz, 0.66, moss); put(ibx, hb, ibz, 0.95, moss);
    put(ax, ha - fall, az, 0.5, moss); put(ax, ha - thick, az, 0.3, 0); put(bx, hb - thick, bz, 0.3, 0);
    put(ax, ha - fall, az, 0.5, moss); put(bx, hb - thick, bz, 0.3, 0); put(bx, hb - fall, bz, 0.5, moss);
  }
}

/** `poly` cut by the line through `at`, the side `away` points from kept. */
export function cutFloor(poly: readonly FloorSpot[], at: FloorSpot, away: FloorSpot): FloorSpot[] {
  const side = (p: FloorSpot): number => (p[0] - at[0]) * away[0] + (p[1] - at[1]) * away[1], out: FloorSpot[] = [];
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

/** How a course of paving is laid: its slabs' tone and moss, the joints between them (m), its tops' height (m), and the
 *  share of its slabs gone and cracked across. */
export interface PaverCourse {
  seed: number; tone: number; moss: number; joint: number; top: number; gone: number; cracked: number; warm?: number;
}

/** A slab's own colour and lie, drawn. */
function drawLook(rng: () => number, c: PaverCourse, shade: number): SlabLook {
  const k = c.tone * shade * (0.8 + 0.34 * rng()), warm = (c.warm ?? 0.02) * (rng() - 0.3);
  const sunk = rng() < 0.12 ? 0.012 : 0;
  return { top: c.top - sunk - rng() * 0.004, tint: [k * (1 + warm), k, k * (1 - warm)], moss: c.moss,
    lean: [(rng() - 0.5) * 0.012, (rng() - 0.5) * 0.012] };
}

/** `poly` laid, or cracked across and laid in two with a finger between, or left out. */
function layOne(floor: Floor, poly: FloorSpot[], rng: () => number, c: PaverCourse, shade: number, keep = false): void {
  const gone = rng() < c.gone, cracked = rng() < c.cracked, look = drawLook(rng, c, shade), turn = rng() * Math.PI;
  const chip = rng(), corner = Math.floor(rng() * poly.length);
  if (gone && !keep) return;
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  // (a corner knocked off one in four)
  let whole = poly;
  if (chip < 0.26) {
    const [px, pz] = poly[corner], t = 0.2 + chip;
    whole = cutFloor(poly, [px + (cx - px) * t, pz + (cz - pz) * t], [px - cx, pz - cz]);
  }
  if (!cracked) {
    layPaver(floor, whole, look);
    return;
  }
  const n: FloorSpot = [Math.cos(turn), Math.sin(turn)], gap = 0.008;
  layPaver(floor, cutFloor(whole, [cx + n[0] * gap, cz + n[1] * gap], [-n[0], -n[1]]), look);
  layPaver(floor, cutFloor(whole, [cx - n[0] * gap, cz - n[1] * gap], n), { ...look, top: look.top - 0.005, lean: [look.lean![1], look.lean![0]] });
}

/** A ring of slabs about (x, z) from `r0` to `r1` out, each some `long` m round, from the way `from` to `to` (rad, 0
 *  along +z, all round by default); `allow` leaves out a slab whose middle it refuses, `trim` cuts each first. */
export function layRing(floor: Floor, c: PaverCourse, at: FloorSpot, r0: number, r1: number, long: number,
  o: { from?: number; to?: number; shade?: number; keep?: boolean; allow?: (x: number, z: number) => boolean;
    trim?: (poly: FloorSpot[]) => FloorSpot[] } = {}): void {
  const from = o.from ?? 0, to = o.to ?? TAU, rng = mulberry(c.seed + Math.round(r0 * 1000)), mid = (r0 + r1) / 2;
  const count = Math.max(1, Math.round(((to - from) * mid) / long)), off = o.to === undefined ? rng() : 0, half = c.joint / 2;
  // (its slabs of uneven lengths: the cuts moved a little either way, the first and last where they are)
  const cuts = Array.from({ length: count + 1 }, (_, i) => i + (i && i < count ? (rng() - 0.5) * 0.4 : 0));
  for (let k = 0; k < count; k++) {
    const a0 = from + ((cuts[k] + off) / count) * (to - from), a1 = from + ((cuts[k + 1] + off) / count) * (to - from);
    const am = (a0 + a1) / 2, steps = Math.max(1, Math.round(((a1 - a0) * r1) / 0.45));
    let poly: FloorSpot[] = [];
    for (let s = 0; s <= steps; s++) {
      const a = a0 + half / r0 + (a1 - a0 - c.joint / r0) * (s / steps);
      poly.push([at[0] + Math.sin(a) * (r0 + half), at[1] + Math.cos(a) * (r0 + half)]);
    }
    for (let s = steps; s >= 0; s--) {
      const a = a0 + half / r1 + (a1 - a0 - c.joint / r1) * (s / steps);
      poly.push([at[0] + Math.sin(a) * (r1 - half), at[1] + Math.cos(a) * (r1 - half)]);
    }
    if (o.trim) poly = o.trim(poly);
    const allowed = !o.allow || o.allow(at[0] + Math.sin(am) * mid, at[1] + Math.cos(am) * mid);
    if (allowed && poly.length > 2) layOne(floor, poly, rng, c, o.shade ?? 1, o.keep);
    else for (let n = 0; n < 9; n++) rng();
  }
}

/** A straight way `wide` m wide from `near` to `far` m out from `at` toward the way `toward` (rad), in courses `deep`
 *  long, each of `across` slabs broken joint over joint between two borders of long stones `border` m wide. */
export function layWay(floor: Floor, c: PaverCourse, at: FloorSpot, toward: number, near: number, far: number, wide: number,
  o: { deep?: number; across?: number; border?: number; allow?: (x: number, z: number) => boolean } = {}): void {
  const rng = mulberry(c.seed + 77), { deep = 0.8, across = 2, border = 0.3 } = o, half = c.joint / 2;
  const s = Math.sin(toward), n = Math.cos(toward);
  const place = (u: number, v: number): FloorSpot => [at[0] + n * u + s * v, at[1] - s * u + n * v];
  const box = (u0: number, v0: number, u1: number, v1: number, shade: number): void => {
    const poly = [place(u0 + half, v0 + half), place(u1 - half, v0 + half), place(u1 - half, v1 - half), place(u0 + half, v1 - half)];
    const [mx, mz] = place((u0 + u1) / 2, (v0 + v1) / 2);
    if (!o.allow || o.allow(mx, mz)) layOne(floor, poly, rng, c, shade);
  };
  const inner = wide / 2 - border, rows = Math.max(1, Math.round((far - near) / deep)), step = (far - near) / rows;
  for (let r = 0; r < rows; r++) {
    const v0 = near + r * step, v1 = v0 + step, split = r % 2 ? 0.5 : 0.5 / across + 0.18;
    const cuts = [-inner];
    for (let k = 0; k < across; k++) {
      const u = -inner + ((k + split) / across) * inner * 2 + (rng() - 0.5) * 0.12;
      if (u > -inner + 0.22 && u < inner - 0.22) cuts.push(u);
    }
    cuts.push(inner);
    for (let k = 0; k + 1 < cuts.length; k++) box(cuts[k], v0, cuts[k + 1], v1, 1);
  }
  const posts = Math.max(1, Math.round((far - near) / (deep * 1.7))), long = (far - near) / posts;
  for (const side of [-1, 1]) {
    for (let r = 0; r < posts; r++) {
      const v0 = near + r * long, u0 = side < 0 ? -wide / 2 : inner;
      box(u0, v0, u0 + border, v0 + long, 1.16);
    }
  }
}
