// What the Ember & Oak's lodgers wear and carry, close to: boots with a welted sole, a stacked heel, a creased instep and
// a turned cuff; a hat felted and creased; a cloak in folds on a collar; a satchel and a pack, stitched and buckled. From
// Kenneth's list of 24 Dec 2026: "boots need a ton of work" (they were tubes on slabs).
import { type Geometry, type LitMaterial, Node } from '../engine/api/index.ts';
import { mulberry } from '../util';
import type { Mats } from './rooms';
import type { Cloths } from './tavernCloth';
import { between, blend, cord, mottle, paintsOf, type Point, shade, skin, stand, thrown, type Tone, tone } from './tavernSculpt';

/** The sole's outline at `t` round it (0 the toe, a half the heel), seen from above: [out to the side, forward] (m), the
 *  foot's inner side fuller at its ball; `s` 1 a right foot. */
function sole(t: number, s: number, grown = 0): [number, number] {
  const a = t * Math.PI * 2, f = Math.cos(a), side = Math.sin(a), along = f > 0 ? f : f * 0.98;
  // (broad at the ball, waisted at the arch, round at the heel)
  const z = 0.055 + along * (0.142 + grown), u = (along + 1) / 2;
  const half = 0.033 + 0.018 * Math.exp(-(((u - 0.72) / 0.24) ** 2)) + 0.004 * Math.exp(-(((u - 0.12) / 0.14) ** 2));
  const round = Math.sign(side) * Math.pow(Math.abs(side), 0.56), bend = s * 0.010 * Math.sin(u * Math.PI * 1.1 - 0.5);
  return [round * (half + grown) + bend, z];
}

/** One boot's upper: rings from its welt up over the foot to the ankle, up the shaft to its top. */
function upper(s: number, dye: Tone, high: number): Geometry {
  const nu = 28, bend = 0.36;
  return skin(nu, 22, (u, v) => {
    const a = v * Math.PI * 2, [sx, sz] = sole(v, s);
    if (u < bend) {
      // (the foot: the sole's outline drawn up and back onto the ankle, higher over the instep than the toe)
      const t = u / bend, back = between(0.12, 1, t), front = (sz + 0.09) / 0.29;
      const dome = Math.sin(Math.min(1, t * 1.15) * Math.PI / 2);
      const ax = Math.sin(a) * 0.043, az = -0.038 + Math.cos(a) * 0.05;
      const swell = 1 + 0.07 * Math.sin(Math.min(1, t * 2.2) * Math.PI);
      const x = sx * swell * (1 - back) + ax * back, z = 0.055 + (sz - 0.055) * (1 + 0.02 * Math.sin(t * 3)) * (1 - back) + (az - 0.055) * back;
      const y = 0.024 + dome * (0.052 + 0.056 * (1 - front) * t) + 0.03 * back * t;
      // (it creases across where the toes bend, and at the ankle)
      const crease = 0.002 * Math.sin((z - 0.02) * 260) * between(0.35, 0.6, t) * between(0.98, 0.75, t) * Math.max(0, Math.cos(a));
      return [x, y + crease, z];
    }
    const t = (u - bend) / (1 - bend), up = 0.138 + (high - 0.138) * t;
    // (the shaft: in at the ankle, out at the calf, slumped in soft rolls low down, its top cut lower behind)
    const roll = 0.0042 * Math.sin(t * 27 + Math.sin(a + s) * 1.5) * (1 - between(0.25, 0.75, t)), calf = 0.013 * between(0.1, 0.7, t);
    const rx = 0.043 + calf + roll, rz = 0.05 + calf * 1.25 + roll, lean = -0.012 * t;
    return [Math.sin(a) * rx + s * 0.004 * t, up - 0.014 * t * (1 - Math.cos(a)) / 2, -0.038 + lean + Math.cos(a) * rz];
  }, (u, v) => {
    const a = v * Math.PI * 2, grain = 1 + 0.1 * mottle(u * 60, a * 9, 3) + 0.05 * mottle(u * 190, a * 30, 1);
    const scuffed = between(0.13, 0.02, u) * (0.5 + 0.5 * Math.cos(a)), dusty = between(0.1, 0, u) * 0.5;
    const seam = Math.abs(Math.sin(a)) > 0.985 && u > 0.3 ? 0.55 : 1, cap = Math.abs(u - 0.13 - 0.02 * Math.cos(a * 2)) < 0.013 && Math.cos(a) > 0.35 ? 0.6 : 1;
    return shade(blend(blend(dye, tone('#a07a50'), scuffed * 0.45), tone('#7d6a4e'), dusty), grain * seam * cap * (0.8 + 0.25 * between(0.05, 0.5, u)));
  }, { closed: true, flipped: true });
}

/** A slab of the sole's shape from `low` to `up` (m), `grown` past the foot, its heel's part alone when `heel`. */
function slab(s: number, low: number, up: number, grown: number, dye: Tone, heel = false): Geometry {
  const point = (t: number): [number, number] => {
    const [x, z] = sole(t, s, grown);
    // (the heel's front is cut straight across, no broader than the heel)
    return heel ? [Math.max(-0.039, Math.min(0.039, x)), Math.min(z, -0.022)] : [x, z];
  };
  const rings: [number, number][] = [[0, up], [1, up], [1, low], [0, low]];
  return skin(3, 24, (u, v) => {
    const [out, y] = rings[Math.round(u * 3)], [x, z] = point(v), mid = heel ? -0.06 : 0.05;
    return [x * out, y, mid + (z - mid) * out];
  }, (u) => shade(dye, u > 0.4 ? 0.75 : 1), { closed: true });
}

/** A pair of boots stood by each other at (x, z), one a little ahead and turned out, as they're taken off. */
export function boots(g: Node, M: Mats, x: number, z: number, turn: number, dye = '#5b3a22'): void {
  const { matt, satin } = paintsOf(M), pair = new Node(), leather = tone(dye), strap = shade(leather, 0.6), brass = tone('#a8803c');
  pair.position.set(x, 0, z);
  pair.rotation.y = turn;
  g.add(pair);
  for (const s of [-1, 1]) {
    const one = new Node(), high = 0.33;
    one.position.set(s * 0.068, 0, s * 0.017);
    one.rotation.y = s * 0.13;
    pair.add(one);
    stand(one, slab(s, 0.012, 0.022, 0.007, tone('#3a2617')), satin);
    stand(one, slab(s, 0.022, 0.0265, 0.0045, tone('#8a6238')), satin);
    for (const [low, up, d] of [[0, 0.0062, '#1d1510'], [0.0062, 0.0125, '#4a3220']] as const) stand(one, slab(s, low, up, 0.005, tone(d), true), satin);
    // (the welt's stitches, pale on its edge)
    for (let k = 0; k < 30; k++) {
      const [px, pz] = sole((k + 0.5) / 30, s, 0.0032), stitch = stand(one, thrown([[0.0011, -0.003], [0.0014, 0], [0.0011, 0.003]], 4, () => tone('#cdb684')), matt, px, 0.0268, pz, false);
      const [qx, qz] = sole((k + 0.7) / 30, s, 0.0032);
      stitch.rotation.set(Math.PI / 2, 0, -Math.atan2(qx - px, qz - pz), 'YXZ');
    }
    stand(one, upper(s, leather, high), satin);
    // (its cuff turned down over the top, its lining inside, dark down the shaft)
    const rim = (a: number, grown: number, up: number): Point => [Math.sin(a) * (0.057 + grown) + s * 0.004, high - 0.014 * (1 - Math.cos(a)) / 2 + up, -0.05 + Math.cos(a) * (0.0665 + grown)];
    const cuff = [[0.0045, -0.062], [0.0062, -0.058], [0.0058, -0.02], [0.0045, 0.002], [0, 0.0055], [-0.0045, 0.001], [-0.007, -0.05], [-0.0145, -0.12], [-0.0615, -0.125]] as const;
    stand(one, skin(8, 22, (u, v) => {
      const [grown, up] = cuff[Math.round(u * 8)], a = v * Math.PI * 2;
      return rim(a, grown + (u < 0.4 ? 0.0016 * Math.sin(a * 5) : 0), up * (u < 0.2 ? 1 + 0.1 * Math.sin(a * 2 + 1) : 1));
    }, (u, v) => shade(u > 0.8 ? tone('#1c130c') : blend(tone('#8a6238'), leather, u > 0.5 ? 0.8 : 0.35), (u < 0.2 ? 0.7 : 1) * (1 + 0.1 * mottle(v * 30, u * 9, 2))), { closed: true, flipped: true }), satin);
    // (a strap over the instep with its buckle, a pull at the cuff)
    const over = (up: number): Point[] => Array.from({ length: 11 }, (_, k): Point => {
      const a = (k / 10) * Math.PI * 2;
      return [Math.sin(a) * 0.0475, up + 0.012 * Math.cos(a), -0.038 + Math.cos(a) * 0.0555];
    });
    for (const dy of [0, 0.0045, 0.009]) stand(one, cord(over(0.15 + dy), 0.003, strap, 4, 1), satin);
    stand(one, cord([[s * 0.047, 0.146, -0.03], [s * 0.052, 0.146, -0.046], [s * 0.05, 0.166, -0.047], [s * 0.05, 0.166, -0.03], [s * 0.047, 0.146, -0.03]], 0.0021, brass, 5), paintsOf(M).glaze);
    for (const q of [-1, 1]) stand(one, cord([[q * 0.061, high - 0.05, -0.05], [q * 0.066, high + 0.012, -0.047], [q * 0.056, high + 0.014, -0.05], [q * 0.052, high - 0.035, -0.052]], 0.0036, strap, 5), satin);
  }
}

/** A broad felt hat hung by its crown on a peg at (x, y): its brim dipped, its crown pinched, a cord round it, a plume. */
export function hat(g: Node, M: Mats, x: number, y: number, colour: string): void {
  const { matt } = paintsOf(M), h = new Node(), felt = tone(colour);
  h.position.set(x, y - 0.05, 0.05);
  h.rotation.x = Math.PI / 2 - 0.16;
  g.add(h);
  const outline = [[0.176, 0.012], [0.18, 0.016], [0.176, 0.02], [0.14, 0.014], [0.105, 0.012], [0.094, 0.022], [0.089, 0.05], [0.084, 0.085], [0.074, 0.112], [0.054, 0.124], [0.028, 0.118], [0, 0.112]] as const;
  stand(h, skin(outline.length - 1, 28, (u, v) => {
    const k = Math.round(u * (outline.length - 1)), [r, up] = outline[k], a = v * Math.PI * 2, brim = between(5, 1, k), crown = between(6, 10, k);
    const pinch = 1 - 0.24 * crown * Math.exp(-((Math.sin(a) * 2.2) ** 2)) * Math.max(0, Math.cos(a));
    return [Math.sin(a) * r * pinch * (1 - 0.06 * brim), up + brim * (0.018 * Math.cos(a * 2) + 0.006 * Math.sin(a * 3 + 1)) - crown * 0.016 * Math.exp(-((Math.sin(a) * 3) ** 2)), Math.cos(a) * r * pinch];
  }, (u, v) => shade(felt, 0.86 + 0.12 * mottle(u * 40, v * 50, 2) + (u < 0.2 ? 0.14 : 0)), { closed: true, both: true }), matt);
  const round = (r: number, up: number): Point[] => Array.from({ length: 17 }, (_, k): Point => [Math.sin((k / 16) * Math.PI * 2) * r, up, Math.cos((k / 16) * Math.PI * 2) * r]);
  stand(h, cord(round(0.0965, 0.024), 0.0052, tone('#b08a44'), 6, 2), matt);
  stand(h, cord(round(0.0945, 0.034), 0.004, shade(tone('#b08a44'), 0.7), 6, 2), matt);
  plume(h, matt, [0.088, 0.03, 0.02], tone('#a43c26'));
}

/** A feather laid back along the crown from `from`: its quill, its vane curling, notched. */
function plume(h: Node, matt: LitMaterial, from: Point, colour: Tone): void {
  const at = (u: number): Point => [from[0] + 0.02 * Math.sin(u * 2.4), from[1] + 0.025 + 0.05 * u - 0.045 * u * u, from[2] - 0.21 * u];
  stand(h, cord([0, 0.35, 0.7, 1].map(at), (u) => 0.0017 * (1 - 0.7 * u), [0.8, 0.74, 0.6], 5), matt, 0, 0, 0, false);
  stand(h, skin(22, 6, (u, v) => {
    const p = at(0.12 + 0.88 * u), s = v * 2 - 1, wide = 0.021 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), 0.6);
    return [p[0] + Math.abs(s) * 0.006, p[1] + s * wide, p[2] - Math.abs(s) * 0.018 + (Math.round(u * 22) % 5 === 0 ? 0.006 * Math.abs(s) : 0)];
  }, (u, v) => shade(blend(colour, [0.9, 0.7, 0.45], 0.25 * between(0.6, 1, u)), 0.74 + 0.26 * Math.abs(v * 2 - 1) + 0.08 * Math.sin(u * 150)), { both: true }), matt, 0, 0, 0, false);
}

/** A cloak hung by its loop from a peg at (x, y), `long` m: a collar turned over, a clasp, folds deep from its neck. */
export function cloak(g: Node, M: Mats, cloths: Cloths, dye: string, x: number, y: number, long: number): void {
  const { matt } = paintsOf(M), cloth = cloths.of(dye, true);
  // (gathered at the peg, its folds few and deep, each opening toward the hem and swinging a little)
  const wide = (u: number): number => 0.05 + 0.155 * Math.pow(u, 0.42) + 0.035 * u;
  const geometry = skin(13, 50, (u, v) => {
    const s = v * 2 - 1, half = wide(u), fold = Math.cos(s * Math.PI * 5.5 + 0.5 * Math.sin(u * 3)), deep = 0.010 + 0.026 * between(0, 0.45, u);
    const drop = u * long * (1 - 0.035 * Math.abs(s) ** 3) + 0.03 * Math.abs(s) * (1 - u);
    return [s * half + 0.012 * Math.sin(s * Math.PI * 5.5) * u, -drop, 0.052 + 0.034 * between(0.1, 0.65, u) + 0.042 * Math.cos(s * Math.PI / 2) * (0.5 + 0.5 * u) + fold * deep * (1 - 0.35 * s * s)];
  }, () => [1, 1, 1], { both: false });
  const { uv } = geometry.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2.6, uv.getY(k) * long * 5);
  stand(g, geometry, cloth, x, y, 0.004);
  const lined = shade(tone(dye), 0.62), collar = skin(6, 24, (u, v) => {
    const s = v * 2 - 1, a = s * 1.9, r = 0.05 + 0.032 * u;
    return [Math.sin(a) * r * 1.25, 0.022 - 0.075 * u * (0.7 + 0.3 * Math.abs(s)) + 0.016 * Math.sin(u * Math.PI), 0.05 + Math.cos(a) * r * 0.75];
  }, (u) => shade(lined, 0.8 + 0.4 * u), { both: true });
  stand(g, collar, matt, x, y, 0.004);
  const clasp = tone('#b48a44');
  for (const s of [-1, 1]) {
    const pin = stand(g, thrown([[0, 0], [0.013, 0], [0.0145, 0.003], [0.011, 0.0055], [0.006, 0.006], [0, 0.009]], 16, (up, a) => shade(clasp, 0.8 + 0.25 * Math.abs(Math.sin(a * 4)))), paintsOf(M).glaze, x + s * 0.034, y - 0.052, 0.106);
    pin.rotation.x = Math.PI / 2;
  }
  stand(g, cord([[x - 0.03, y - 0.054, 0.114], [x, y - 0.068, 0.119], [x + 0.03, y - 0.054, 0.114]], 0.002, clasp, 5, 4), paintsOf(M).glaze);
}

/** A leather bag's body `wide` by `high` by `deep`, full below, its corners soft, creased. */
function bag(wide: number, high: number, deep: number, dye: Tone, sag = 0.12): Geometry {
  return skin(16, 32, (u, v) => {
    const a = v * Math.PI * 2, up = Math.sin((u - 0.5) * Math.PI), ring = Math.pow(Math.cos((u - 0.5) * Math.PI), 0.42);
    const box = (c: number): number => Math.sign(c) * Math.pow(Math.abs(c), 0.5), full = 1 + sag * -up;
    return [box(Math.cos(a)) * (wide / 2) * ring * (1 + 0.02 * Math.sin(up * 9)), up * (high / 2), box(Math.sin(a)) * (deep / 2) * ring * full];
  }, (u, v) => shade(dye, 0.84 + 0.12 * mottle(u * 21, v * 34, 5) + 0.05 * mottle(u * 90, v * 130, 1) - 0.14 * between(0.2, 0, u)), { closed: true });
}

/** A flap over a bag's front from `top`, `long` down it, its foot rounded, its edge stitched. */
function flap(wide: number, long: number, deep: number, dye: Tone): Geometry {
  return skin(14, 14, (u, v) => {
    const s = v * 2 - 1, reach = long * (1 - 0.16 * Math.abs(s) ** 3), over = Math.min(1, u * 3.2), down = Math.max(0, u - 0.3125) / 0.6875;
    const bend = over * Math.PI / 2;
    return [s * (wide / 2) * (1 + 0.012 * u), 0.012 * Math.cos(bend) - down * reach, -deep / 2 + (deep + 0.008) * Math.sin(bend) + 0.007 * Math.sin(down * Math.PI)];
  }, (u, v) => {
    const edge = Math.min(v, 1 - v, (1 - u) * 1.3), stitch = edge > 0.045 && edge < 0.075 && Math.sin((v + u) * 150) > 0 ? 1.7 : 1;
    return shade(dye, stitch * (0.88 + 0.14 * mottle(u * 14, v * 17, 8)));
  }, { both: true });
}

/** A strap's buckle, a square ring and its tongue, facing +z at (x, y, z). */
function buckle(g: Node, M: Mats, x: number, y: number, z: number, wide = 0.026): void {
  const h = wide / 2, p = (a: number, b: number): Point => [x + a * h, y + b * h * 0.85, z];
  stand(g, cord([p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), p(-1, -1)], wide * 0.09, tone('#b08a48'), 6, 5), paintsOf(M).glaze);
  stand(g, cord([p(-1, 0), [x, y, z + 0.003], p(1.05, 0)], wide * 0.06, tone('#8f6d34'), 5), paintsOf(M).glaze, 0, 0, 0, false);
}

/** A flat strap along `points`, two cords' breadth: cut leather, its edges dark. */
function strap(g: Node, M: Mats, points: readonly Point[], wide: number, dye: Tone, across: Point = [1, 0, 0]): void {
  const line = (s: number): Point[] => points.map(([x, y, z]): Point => [x + across[0] * s, y + across[1] * s, z + across[2] * s]);
  const lanes = 4, r = wide / lanes;
  for (let k = 0; k < lanes; k++) {
    const s = (k - (lanes - 1) / 2) * r * 1.0;
    stand(g, cord(line(s), r * 0.62, shade(dye, k % 3 ? 1.08 : 0.72), 5, 3), paintsOf(M).satin, 0, 0, 0, k === 1);
  }
}

/** A leather satchel hung by its strap from a peg at (x, y). */
export function satchel(g: Node, M: Mats, x: number, y: number): void {
  const { satin } = paintsOf(M), hide = tone('#6b4426'), z = 0.064, low = y - 0.44;
  strap(g, M, [[x - 0.128, low + 0.03, z], [x - 0.112, low + 0.16, z], [x - 0.02, y - 0.012, 0.062], [x, y + 0.004, 0.06], [x + 0.02, y - 0.012, 0.062], [x + 0.112, low + 0.16, z], [x + 0.128, low + 0.03, z]], 0.022, shade(hide, 0.8), [0, 0, 1]);
  stand(g, bag(0.255, 0.2, 0.085, hide), satin, x, low, z);
  stand(g, flap(0.258, 0.125, 0.088, shade(tone('#7d5230'), 1)), satin, x, low + 0.092, z);
  for (const s of [-1, 1]) {
    const at = z + 0.056;
    strap(g, M, [[x + s * 0.068, low + 0.035, at], [x + s * 0.068, low - 0.02, at + 0.003], [x + s * 0.068, low - 0.062, at - 0.004]], 0.016, shade(hide, 0.62));
    buckle(g, M, x + s * 0.068, low - 0.022, at + 0.006, 0.024);
  }
}

/** A traveller's pack stood against the wall: a canvas body, a hide flap, two pockets, straps and a blanket roll. */
export function pack(g: Node, M: Mats, cloths: Cloths, wool: string): void {
  const { satin, matt } = paintsOf(M), canvas = tone('#6d5f3f'), hide = tone('#5e3d24'), rng = mulberry(12);
  stand(g, bag(0.33, 0.44, 0.2, canvas, 0.16), matt, 0, 0.222, 0.125);
  stand(g, flap(0.32, 0.17, 0.2, hide), satin, 0, 0.432, 0.125);
  for (const s of [-1, 1]) {
    stand(g, bag(0.125, 0.15, 0.075, shade(canvas, 0.86), 0.2), matt, s * 0.082, 0.115, 0.238);
    stand(g, flap(0.128, 0.055, 0.074, shade(hide, 1.1)), satin, s * 0.082, 0.186, 0.238);
    buckle(g, M, s * 0.082, 0.145, 0.284, 0.018);
    strap(g, M, [[s * 0.1, 0.43, 0.236], [s * 0.1, 0.33, 0.246], [s * 0.1, 0.24, 0.244]], 0.02, shade(hide, 0.7));
    buckle(g, M, s * 0.1, 0.29, 0.253, 0.028);
  }
  // (the blanket rolled, its end a spiral, bound by two straps)
  const roll = 0.072, blanket = cloths.of(wool, true);
  const body = skin(8, 30, (u, v) => {
    const a = -v * Math.PI * 2, r = roll * (1 + 0.025 * Math.sin(u * 19) + (v > 0.93 ? 0.035 : 0));
    return [(u - 0.5) * 0.43, Math.cos(a) * r, Math.sin(a) * r];
  }, () => [1, 1, 1], { closed: true }), { uv } = body.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2.3, uv.getY(k) * 2.2);
  stand(g, body, blanket, 0, 0.506, 0.122);
  for (const s of [-1, 1]) {
    const end = stand(g, thrown([[roll, 0], [roll * 0.5, 0.005], [0, 0.006]], 26, () => shade(tone(wool), 0.55)), matt, s * 0.215, 0.506, 0.122);
    end.rotation.z = -s * Math.PI / 2;
    const coil = Array.from({ length: 26 }, (_, k): Point => {
      const a = k * 0.85, r = roll * (0.12 + 0.82 * (k / 25));
      return [s * 0.2175, 0.506 + Math.cos(a) * r, 0.122 + Math.sin(a) * r];
    });
    stand(g, cord(coil, 0.0034, shade(tone(wool), 1.25), 4, 2), matt, 0, 0, 0, false);
    const bound = Array.from({ length: 13 }, (_, k): Point => [s * 0.12, 0.506 + Math.cos((k / 12) * Math.PI * 2) * (roll + 0.003), 0.122 + Math.sin((k / 12) * Math.PI * 2) * (roll + 0.003)]);
    strap(g, M, bound, 0.018, shade(hide, 0.75));
    buckle(g, M, s * 0.12, 0.506 + 0.01 * rng(), 0.122 + roll + 0.009, 0.024);
  }
}
