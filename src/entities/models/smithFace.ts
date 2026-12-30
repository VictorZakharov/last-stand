// The forge's smith's head past its sculpt (world/castle/folkFace.ts `forgeSmith`): a beard laid lock by lock and drawn through a brass
// ring, a heavy moustache and brows, and the red band tied round his hair, its knot and tails at the back, by which he's
// told from above among the village's folk.
import { CatmullRom3, Geometry, LitMaterial, mergeGeometries, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { lerp, mulberry, smooth } from '../../util';
import { hairCard, type Head } from '../../world/castle/folkHead';
import { HEAD_MM, toGroup } from './head';
import { rowsSurface } from './merchant';
import type { Add, SmithCloths } from './smithDress';

/** where the beard is drawn together (mm of the face's frame), and how far it hangs past it */
const RING = { y: -42, z: 97, r: 15 }, TAIL = 58;
/** the band's middle over his brow and at the back of his head (mm), and half its width */
const BAND = { front: 163, back: 128, half: 10.5 };

/** The beard, the moustache, the brows and the band put on `head`. */
export function* groomSmith(head: Head, add: Add, M: SmithCloths): Generator<void> {
  const tufts = head.beards[1].material as LitMaterial, rng = mulberry(4417), centre = toGroup(0, 60, 12), locks: Geometry[] = [];
  /** a grey lock here and there, more of them down his chin's middle */
  const tone = (grey: number): number => (rng() < grey ? 7 + rng() * 6 : 1.1 + rng() * 1.6);
  // --- the beard: rooted along his jaw and chin, falling full, then drawn in to the ring ---
  for (const s of [-1, 1]) {
    for (let i = 0; i < 120; i++) {
      const k = rng() ** 0.8, a = k * 1.5, x = 64 * Math.sin(a), z = 32 + 70 * Math.cos(a), deep = rng();
      const y = 26 + 50 * k * k + rng() * 12, wave = (rng() - 0.5) * 9, out = 4 + deep * 9, drawn = rng();
      // (the ones at the chin run to the ring, the cheeks' lie shorter over them)
      const goes = 1 - k * 0.95, foot = lerp(6 - 14 * rng(), RING.y + 4, goes), fx = lerp(x * 0.82, (drawn - 0.2) * RING.r * 0.8, smooth(goes)), fz = lerp(z - 2, RING.z + 8 * Math.cos(drawn * 5), goes);
      const pts = [
        toGroup(s * x * 0.93, y, z - 7),
        toGroup(s * (x * 1.03 + wave * 0.3), y - 13, z + out * 0.7),
        toGroup(s * (lerp(x, fx, 0.3) + wave), lerp(y, foot, 0.45), lerp(z, fz, 0.35) + out + 6 * goes),
        toGroup(s * (lerp(x, fx, 0.72) - wave * 0.6), lerp(y, foot, 0.78), lerp(z, fz, 0.72) + out * 0.8 + 4 * goes),
        toGroup(s * fx, foot, fz),
      ];
      const tint = tone(0.1 + 0.16 * goes), wide = tint > 5 ? 0.0024 : 0.0068;
      locks.push(hairCard(pts, (u) => wide * Math.min(1, 5 * u) * (1 - 0.72 * u), centre, 7, wave * 0.05, (u) => tint * (0.55 + 0.7 * u)));
    }
    yield;
    // --- the moustache: out from under his nose, over his lip, down past the corners of his mouth ---
    for (let i = 0; i < 46; i++) {
      const t = rng(), d = rng() * 4, drop = rng() * 9;
      const pts = [
        toGroup(s * (0.5 + 5 * t), 64 - 4 * t, 95), toGroup(s * (8 + 5 * t), 61 - 5 * t, 104 + d), toGroup(s * (19 + 4 * t), 53 - 6 * t, 105 + d),
        toGroup(s * (29 + 4 * t), 40 - 7 * t, 98 + d), toGroup(s * (34 + 5 * t), 24 - 6 * t - drop, 91 + d), toGroup(s * (34 + 4 * t), 12 - drop, 88 + d),
      ];
      const tint = tone(0.16), wide = tint > 5 ? 0.0018 : 0.0044;
      locks.push(hairCard(pts, (u) => wide * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)) ** 0.6, centre, 9, s * 0.25, (u) => tint * (0.6 + 0.8 * u), (_u, n) => n.set(s * 0.25, 0.1, 1).normalize()));
    }
    // --- the brows: thick, low, bristling outward ---
    for (let i = 0; i < 34; i++) {
      const u = rng(), y = 116 + rng() * 5, at = lerp(9, 44, u), lie = 82 + 9 * Math.sin(Math.PI * Math.min(1, u + 0.25));
      const z = head.surface(s * Math.atan2(at, lie), Math.asin((y - 95) / 130), 1.4), z2 = head.surface(s * Math.atan2(at + 12, lie), Math.asin((y - 93 - 5 * u) / 130), 4 + rng() * 2);
      const mid = z.clone().lerp(z2, 0.5).add(new Vec3(0, 0.002, 0.002));
      locks.push(hairCard([z, mid, z2], (t) => 0.0048 * (1 - 0.85 * t), centre, 3, 0.2, () => (i % 7 ? 1.2 : 5)));
    }
    yield;
  }
  // --- past the ring: a thick tail of it, tapering ---
  for (let i = 0; i < 44; i++) {
    const a = rng() * Math.PI * 2, r = RING.r * 0.72 * Math.sqrt(rng()), long = TAIL * (0.55 + 0.45 * rng()), x = Math.sin(a) * r, z = RING.z + 4 + Math.cos(a) * r * 0.8;
    const pts = [toGroup(x * 0.8, RING.y + 8, z), toGroup(x * 1.5, RING.y - long * 0.35, z + 4 + Math.cos(a) * 5), toGroup(x * 1.2, RING.y - long * 0.72, z + 3), toGroup(x * 0.35, RING.y - long, z)];
    const tint = tone(0.22);
    locks.push(hairCard(pts, (u) => 0.0074 * (1 - 0.8 * u ** 2), toGroup(0, RING.y - 20, RING.z), 5, 0.3, (u) => tint * (0.7 + 0.5 * u)));
  }
  const mane = add(mergeGeometries(locks), tufts, head.group, 'beard');
  mane.name = 'beard';
  // (what's drawn through the ring, solid behind its locks)
  const solid = new LitMaterial({ color: tufts.color.clone().multiplyScalar(0.8), roughness: 0.95 });
  const core = [[-TAIL * 0.8, 2, 2], [-TAIL * 0.5, 8.5, 2], [-TAIL * 0.2, 12, 1], [0, 12.6, 0], [14, 17, -3], [28, 25, -8], [44, 31, -16]].map(([y, r, back]) =>
    Array.from({ length: 15 }, (_, i) => toGroup(Math.sin((i / 14) * Math.PI * 2) * r, RING.y + y, RING.z + 4 + back + Math.cos((i / 14) * Math.PI * 2) * r * 0.78)));
  add(rowsSurface(core, 3), solid, head.group, 'beard core');
  const at = toGroup(0, RING.y, RING.z + 4), rings = [0, 1, 2].map((k) => shapes.torus((RING.r + (k === 1 ? 1.4 : 0)) * HEAD_MM, (k === 1 ? 3.4 : 2.3) * HEAD_MM, 8, 24).rotateX(Math.PI / 2).scale(1, 1, 0.88).translate(at.x, at.y + (k - 1) * 4.6 * HEAD_MM, at.z));
  add(mergeGeometries(rings), M.brass, head.group, 'beard ring');
  yield;
  // --- the band round his brow, folded cloth, tied behind ---
  const onHead = (az: number, y: number, lift: number): Vec3 => {
    const goal = toGroup(0, y, 0).y, p = new Vec3();
    let lo = -0.6, hi = 1.35;
    for (let k = 0; k < 16; k++) {
      const el = (lo + hi) / 2;
      if (head.surface(az, el, lift, p).y > goal) hi = el; else lo = el;
    }
    return head.surface(az, (lo + hi) / 2, lift, p).clone();
  };
  const round = 56, mid = (az: number): number => lerp(BAND.back, BAND.front, 0.5 + 0.5 * Math.cos(az));
  const section = [[-1, 0.5], [-1.02, 5.2], [-0.62, 7.4], [-0.3, 5.9], [0.05, 7.9], [0.42, 6.3], [0.78, 7.6], [1.02, 5], [1, 0.5]] as const;
  const over = head.hair.length ? 5.5 : 0;
  add(rowsSurface(section.map(([h, lift]) => Array.from({ length: round + 1 }, (_, i) => {
    const az = (i / round) * Math.PI * 2 - Math.PI, hairy = smooth(Math.min(1, Math.max(0, (Math.abs(az) - 0.7) / 0.5)));
    return onHead(az, mid(az) + h * BAND.half + 1.6 * Math.sin(az * 3 + h * 2), lift + over * hairy + 0.7 * Math.sin(az * 7 + h * 3));
  })), 5), M.band, head.group, 'headband');
  const knot = onHead(Math.PI, BAND.back, 9 + over), cloth: Geometry[] = [shapes.sphere(1, 12, 9).scale(0.017, 0.0135, 0.0125).rotateZ(0.3).translate(knot.x, knot.y, knot.z), shapes.torus(0.0125, 0.0048, 6, 14).rotateY(Math.PI / 2).rotateZ(0.35).translate(knot.x, knot.y, knot.z - 0.002)];
  for (const [side, long] of [[-1, 0.115], [1, 0.09]] as const) {
    const path = new CatmullRom3([knot.clone(), knot.clone().add(new Vec3(side * 0.02, -0.004, -0.018)), knot.clone().add(new Vec3(side * 0.034, -long * 0.45, -0.027)), knot.clone().add(new Vec3(side * 0.03, -long, -0.02))]);
    const rows: Vec3[][] = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12, p = path.getPointAt(t), w = lerp(0.007, 0.0175, smooth(Math.min(1, t * 2)));
      rows.push([-1, -0.5, 0, 0.5, 1].map((u) => p.clone().add(new Vec3(u * w, (t === 1 ? -0.008 * u * side : 0) + u * side * 0.006 * t, 0.0035 * Math.cos(u * 4 + t * 5)))));
    }
    cloth.push(rowsSurface(rows, 5));
  }
  add(mergeGeometries(cloth), M.band, head.group, 'headband knot');
}
