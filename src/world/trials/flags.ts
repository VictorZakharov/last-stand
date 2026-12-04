// The stone chamber's floor (world/houses/trials.ts): old flagstones laid over the island's rock long ago and broken
// since, each an irregular slab of its own (the cells round points scattered over the island), a few centimetres apart,
// tilted a little, some cracked in two, some with a corner broken off, some gone and the rock showing where they lay.
// Each slab its own grey, every face flat-shaded as split stone is; one geometry, one draw. Their tops stand within 3 cm
// of the floor's height, so a hero's feet stand on them as on the flat floor (`relief` flat at 0).
import { floats, Geometry } from '../../engine/api/index.ts';
import { mulberry } from '../../util';
import { STONE } from '../../data/houses/trials';
import { guardReach } from './shape';

/** the slabs' spacing (m), how far apart their edges stand (m), how thick they are (m) */
const STEP = 1.2, GAP = 0.07, THICK = 0.1;
/** how many of them are gone, cracked across, and broken at a corner */
const GONE = 0.13, CRACKED = 0.32, CHIPPED = 0.45;
/** a slab's tilt (its rise across a metre at most) and its top's height above the floor's at most (m) */
const TILT = 0.02, RISE = 0.025;
/** how far round the stone's pedestal no slab is laid (m): it stands on the rock */
const PEDESTAL = 2.3;

type Point = [number, number];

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

/** `poly` drawn in toward its middle by `by` (m). */
function shrink(poly: Point[], by: number): Point[] {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  return poly.map(([x, z]) => {
    const d = Math.hypot(x - cx, z - cz), k = d > by * 2 ? 1 - by / d : 0.5;
    return [cx + (x - cx) * k, cz + (z - cz) * k];
  });
}

/** The broken flagstones over the island, one geometry. */
export function brokenFlags(): Geometry {
  const rng = mulberry(4471);
  const sites: { x: number; z: number; laid: boolean }[] = [];
  const span = Math.ceil(20 / STEP);
  for (let gz = -span; gz <= span; gz++) {
    for (let gx = -span; gx <= span; gx++) {
      // (each row half a step along from the last, as a mason lays them)
      const x = (gx + (gz % 2 ? 0.5 : 0) + (rng() - 0.5) * 0.95) * STEP, z = (gz + (rng() - 0.5) * 0.95) * STEP;
      const inside = Math.hypot(x, z) < guardReach(Math.atan2(x, z)) + 0.3;
      sites.push({ x, z, laid: inside && Math.hypot(x - STONE.x, z - STONE.z) > PEDESTAL && rng() > GONE });
    }
  }
  const pos: number[] = [], colour: number[] = [], uv: number[] = [];
  /** one slab's top (its outline at its tilted height) and its sides down into the rock */
  const slab = (poly: Point[]): void => {
    if (poly.length < 3) return;
    const sx = (rng() - 0.5) * 2 * TILT, sz = (rng() - 0.5) * 2 * TILT, cx = poly[0][0], cz = poly[0][1];
    const lift = RISE * 0.3 + rng() * RISE * 0.5;
    const y = (x: number, z: number): number => Math.min(RISE, Math.max(0, lift + sx * (x - cx) + sz * (z - cz)));
    // (old stone, worn and dirtied: greys from dark to middling, some a little warm, some a little green)
    const grey = 0.13 + rng() * rng() * 0.17, warm = (rng() - 0.4) * 0.04, moss = rng() < 0.2 ? 0.015 : 0;
    const c = [grey + warm, grey + warm * 0.4 + moss, grey * 0.97];
    const put = (x: number, h: number, z: number, shade: number, u: number, v: number): void => {
      pos.push(x, h, z);
      colour.push(c[0] * shade, c[1] * shade, c[2] * shade);
      uv.push(u, v);
    };
    for (let i = 1; i < poly.length - 1; i++) {
      for (const [x, z] of [poly[0], poly[i + 1], poly[i]]) put(x, y(x, z), z, 1, x * 0.5, z * 0.5);
    }
    // (its sides darker, worn at their top edge)
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i], [bx, bz] = poly[(i + 1) % poly.length], ya = y(ax, az), yb = y(bx, bz), low = -THICK;
      const along = Math.hypot(bx - ax, bz - az) * 0.5;
      put(ax, ya, az, 0.7, 0, ya);
      put(bx, yb, bz, 0.7, along, yb);
      put(bx, low, bz, 0.45, along, low);
      put(ax, ya, az, 0.7, 0, ya);
      put(bx, low, bz, 0.45, along, low);
      put(ax, low, az, 0.45, 0, low);
    }
  };
  for (const site of sites) {
    if (!site.laid) continue;
    let poly: Point[] = [[site.x - STEP * 1.6, site.z - STEP * 1.6], [site.x + STEP * 1.6, site.z - STEP * 1.6],
      [site.x + STEP * 1.6, site.z + STEP * 1.6], [site.x - STEP * 1.6, site.z + STEP * 1.6]];
    for (const other of sites) {
      if (other === site || Math.abs(other.x - site.x) > STEP * 2.6 || Math.abs(other.z - site.z) > STEP * 2.6) continue;
      poly = clip(poly, [(site.x + other.x) / 2, (site.z + other.z) / 2], [other.x - site.x, other.z - site.z]);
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
      slab(clip(poly, at, [-n[0], -n[1]]));
      slab(clip(poly, back, n));
    } else slab(poly);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.computeVertexNormals();
  return g;
}
