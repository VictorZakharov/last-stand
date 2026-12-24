// The kitchen garden's greenhouse (its plan `SHED`, data/garden.ts; stood by world/places/garden.ts), as a village of
// the time would raise one against the frost: thick walls of field stone, crooked oak over them, small diamond panes in
// lead down both sides and over the sunny slope of the roof, thatch on the other. It was white bars and glass, then a
// wattle shed (from Kenneth: "greenhouse looks too new, try medieval greenhouse. Something that fits that older time").
import { Color, DoubleSide, Geometry, LitMaterial, Mat4, RepeatWrapping, Vec3, floats, type CanvasTexture, type Material } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SHED } from '../data/garden';
import { canvasOf, ctx2d, textureFromCanvas } from '../core/textures';
import { seeThrough } from '../core/seeThrough';
import { mulberry } from '../util';
import { leaf, LEAVES } from './cropKit';
import { BOARDS, boarded } from './farmKit';
import { straws } from './flowers';
import { type Blocks, hungLantern, shaded, type HouseMats } from './houseKit';
import { bar } from './places/oddments';
import { boulderGeo } from './rockGeo';
import { tub } from './yardKit';

const OAK = 0x7a5a3c, DARK = 0x54402c, BOARD = 0x94724c, IRON = 0x3a3733, POT = 0xb5653f, SOIL = 0x3d2b1e;
const RUBBLE = [0x8d8576, 0x9a9282, 0x7f786a, 0x8a7c68, 0xa39a86, 0x77746c], MORTAR = 0x6b6455, MOSS = 0x55682f;
const THATCH = [0xb39a5e, 0xa1884f, 0x8d7746, 0xc0a86a, 0x7d6b42], UNDER = 0x6f5c38, HAZEL = 0x6b5136;
const GREENS = [0x5e9440, 0x4c7f38, 0x74a84e], IVY = [0x3f6630, 0x4a7436, 0x35592a, 0x5c7f38];
const DRIED = [0x7d8a4c, 0x8f8650, 0x6c7f4a, 0x9a86a8];
const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
type Rng = () => number;
const mossy = new Color();

/** how thick its walls are (m) */
const THICK = 0.3;
/** its stones' shapes, shared by all of them */
const STONES = [5, 17, 29, 41].map((seed) => {
  const g = boulderGeo(seed, 1, 1), at = g.attributes.position;
  // (worn blocks, not balls: each point drawn out toward the box round it)
  for (let k = 0; k < at.count; k++) {
    const x = at.getX(k), y = at.getY(k), z = at.getZ(k), out = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) || 1, long = Math.hypot(x, y, z);
    const to = (0.42 + 0.58 * long / out) * (0.9 + 0.1 * long) / long;
    at.setXYZ(k, x * to, y * to, z * to);
  }
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  g.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2).scale(2 / (max.x - min.x), 2 / (max.y - min.y), 2 / (max.z - min.z));
  // (lit as a worn face: by its facets, those turned down were black holes in the wall)
  const lit = g.attributes.normal, way = new Vec3();
  for (let k = 0; k < at.count; k++) {
    way.set(at.getX(k) ** 3, at.getY(k) ** 3, at.getZ(k) * 1.4).normalize();
    lit.setXYZ(k, way.x, way.y, way.z);
  }
  return g;
});

/** A wall of field stones along its frame from `x0` to `x1`, up to `top` at each x: mortar, and the stones laid through
 *  it in rough courses, mossed low down and on their tops. */
function rubble(b: Blocks, H: HouseMats, x0: number, x1: number, top: (x: number) => number, rng: Rng): void {
  const slices = Math.max(1, Math.round((x1 - x0) / 0.2)), each = (x1 - x0) / slices;
  for (let k = 0; k < slices; k++) {
    const x = x0 + (k + 0.5) * each, high = Math.min(top(x - each / 2), top(x + each / 2)) - 0.02;
    if (high > 0.05) b.box(each, high, THICK - 0.1, x, 0, 0, H.dressed, MORTAR);
  }
  for (let y = 0, row = 0; row < 24; row++) {
    const high = 0.15 + rng() * 0.05;
    for (let at = x0 - (row % 2) * 0.08; at < x1 - 0.04;) {
      const w = 0.19 + rng() * 0.19, from = Math.max(x0 - 0.02, at), to = Math.min(x1 + 0.02, at + w), x = (from + to) / 2;
      at += w;
      const room = Math.min(high, top(x) - y);
      if (room < 0.07 || to - from < 0.07) continue;
      const base = RUBBLE[Math.floor(rng() * RUBBLE.length)], shade = 0.82 + rng() * 0.3, moss = Math.max(0, 0.75 - y * 0.7) * rng(), low = y;
      const stone = b.mesh(STONES[Math.floor(rng() * 4)].clone().scale((to - from) * 0.5, room * 0.5, THICK * 0.5 + 0.01 + rng() * 0.03), H.dressed,
        (_x: number, up: number, _z: number, into: Color) => into.set(base).multiplyScalar(shade * (low < 0.1 ? 0.8 : 1)).lerp(mossy.set(MOSS), Math.max(0, Math.min(0.75, moss * (0.5 + up * 9)))));
      stone.position.set(x, y + room / 2, 0);
      stone.rotation.set(0, (rng() - 0.5) * 0.1, (rng() - 0.5) * 0.12);
      stone.castShadow = false;
    }
    y += high;
  }
}
let quarries: CanvasTexture | undefined;
/** Old glass in small diamonds, leaded: each its own green, seeded and smeared, seen through a little. A tile is 0.32 by 0.44 m. */
function leaded(): CanvasTexture {
  if (quarries) return quarries;
  const wide = 128, high = 176, canvas = canvasOf(wide, high), g = ctx2d(canvas), rng = mulberry(431);
  const diamond = (x: number, y: number, tone: string): void => {
    g.fillStyle = tone;
    g.beginPath();
    g.moveTo(x, y - high / 4); g.lineTo(x + wide / 4, y); g.lineTo(x, y + high / 4); g.lineTo(x - wide / 4, y);
    g.fill();
  };
  for (let row = 0; row < 4; row++) for (let k = 0; k < 2; k++) {
    const x = (k + (row % 2) / 2) * wide / 2, y = row * high / 4;
    const tone = `rgba(${142 + rng() * 26 | 0}, ${164 + rng() * 20 | 0}, ${132 + rng() * 22 | 0}, ${(0.26 + rng() * 0.16).toFixed(2)})`;
    for (const ox of [0, wide]) for (const oy of [0, high]) diamond(x + ox, y + oy, tone);
  }
  for (let k = 0; k < 26; k++) {
    g.fillStyle = `rgba(228, 238, 214, ${(0.1 + rng() * 0.2).toFixed(2)})`;
    g.fillRect(rng() * wide, rng() * high, 1 + rng() * 2, 1 + rng() * 5);
  }
  g.strokeStyle = 'rgb(44, 43, 40)';
  g.lineWidth = 4.5;
  g.beginPath();
  for (const s of [-1, 1]) for (let k = -2; k <= 4; k++) {
    g.moveTo(k * wide / 2, s > 0 ? 0 : high);
    g.lineTo(k * wide / 2 + wide, s > 0 ? high : 0);
  }
  g.stroke();
  quarries = textureFromCanvas(canvas);
  quarries.wrapS = quarries.wrapT = RepeatWrapping;
  return quarries;
}
let glazing: Material | undefined;
const glass = (): Material => (glazing ??= seeThrough(new LitMaterial({ map: leaded(), transparent: true, depthWrite: false, side: DoubleSide, roughness: 0.22 }), 'prop'));

/** A light of leaded panes (w, h) in its frame, its foot's middle at the frame's. */
function pane(b: Blocks, x: number, y: number, w: number, h: number): void {
  const g: Geometry = shapes.plane(w, h), uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 0.32, uv.getY(k) * h / 0.44);
  const mesh = b.mesh(g, glass());
  mesh.position.set(x, y + h / 2, 0);
  mesh.castShadow = false;
}

/** Ivy climbing from (0, 0) of its frame, spread `wide` and up `high`, standing off the wall it's on. */
function ivy(b: Blocks, H: HouseMats, wide: number, high: number, many: number, rng: Rng): void {
  for (let k = 0; k < 4; k++) {
    let from = v((rng() - 0.5) * 0.2, 0, 0);
    for (let n = 1; n <= 4; n++) {
      const to = v((k / 3 - 0.5) * wide * n / 4 + (rng() - 0.5) * 0.12, high * n / 4 * (0.75 + rng() * 0.25), 0);
      bar(b, H, from, to, 0.013 - n * 0.002, HAZEL, false);
      from = to;
    }
  }
  for (let k = 0; k < many; k++) {
    const up = rng() ** 0.8, x = (rng() - 0.5) * wide * (0.35 + 0.65 * up);
    leaf(b, H, v(x, up * high, 0.02), 0.085 + rng() * 0.06, 0.08, (rng() - 0.5) * 1.6, 1.0 + rng() * 0.8, IVY[k % 4], LEAVES.lettuce);
  }
}

/** A clay pot of radius `r`; what's in it stands in the frame returned. */
function pot(b: Blocks, H: HouseMats, x: number, y: number, z: number, r: number, turn: number): Blocks {
  const at = b.at(x, y, z, turn);
  at.mesh(shapes.cylinder(r, r * 0.72, r * 1.7, 11), H.dressed, shaded(POT, -r, r, 0.3)).position.y = r * 0.85;
  at.mesh(shapes.cylinder(r * 1.12, r * 1.12, r * 0.34, 11), H.dressed, 0xc4754c).position.y = r * 1.6;
  at.trim(r * 1.3, 0.008, r * 1.3, 0, r * 1.77, 0, H.dressed, SOIL);
  return at.at(0, r * 1.78, 0);
}

/** Potted seedlings and herbs along a bench, empties on the shelf under it. */
function bench(b: Blocks, H: HouseMats, long: number, seed: number): void {
  const rng = mulberry(seed), high = 0.72;
  for (let k = 0; k < 4; k++) b.box(long, 0.035, 0.11, 0, high, -0.18 + k * 0.12, H.dressed, k % 2 ? BOARD : OAK);
  for (const x of [-long / 2 + 0.08, 0, long / 2 - 0.08]) {
    for (const z of [-0.18, 0.18]) b.box(0.06, high, 0.06, x, 0, z, H.dressed, DARK);
  }
  b.box(long, 0.03, 0.4, 0, 0.22, 0, H.dressed, OAK);
  const many = Math.floor(long / 0.33);
  for (let k = 0; k < many; k++) {
    const x = -long / 2 + 0.2 + k * (long - 0.4) / (many - 1), kind = (k + seed) % 3;
    const plant = pot(b, H, x, high + 0.035, (rng() - 0.5) * 0.16, 0.085, rng() * 6);
    for (let n = 0; n < (kind ? 7 : 9); n++) {
      leaf(plant, H, v(0, 0, 0), kind ? 0.2 + rng() * 0.1 : 0.15, kind === 1 ? 0.06 : 0.12, n * 2.4, 0.25 + (n % 3) * 0.3,
        GREENS[n % 3], kind ? undefined : LEAVES.lettuce);
    }
  }
  for (let k = 0; k < 4; k++) pot(b, H, -long / 2 + 0.3 + k * 0.34, 0.25, 0, 0.075, k);
}

/** A bunch of herbs hung head down by its string from `y`. */
function herbs(b: Blocks, H: HouseMats, x: number, y: number, z: number, tone: number, rng: Rng): void {
  const at = b.at(x, y, z, rng() * 6);
  bar(at, H, v(0, 0, 0), v(0, -0.1, 0), 0.004, 0xb09a72, false);
  bar(at, H, v(0, -0.1, 0), v(0, -0.2, 0), 0.016, 0x8a7a50, false);
  for (let k = 0; k < 9; k++) leaf(at, H, v(0, -0.17, 0), 0.24 + rng() * 0.1, 0.055, k * 2.4, 2.75 - (k % 3) * 0.14, tone);
}

/** Shelves across the far end: pots stacked and stood, and two sacks at their foot. */
function shelves(b: Blocks, H: HouseMats, wide: number, rng: Rng): void {
  for (const x of [-wide / 2, wide / 2]) b.box(0.05, 1.6, 0.26, x, 0, 0, H.dressed, DARK);
  for (const y of [0.62, 1.08, 1.54]) {
    b.box(wide, 0.03, 0.27, 0, y, 0, H.dressed, BOARD);
    for (let k = 0; k < 4; k++) {
      const x = -wide / 2 + 0.17 + k * (wide - 0.34) / 3, r = 0.062 + rng() * 0.02;
      if ((k + Math.round(y * 5)) % 3) pot(b, H, x, y + 0.03, 0, r, k);
      else for (let n = 0; n < 3; n++) pot(b, H, x, y + 0.03 + n * 0.055, 0, 0.066, n);
    }
  }
  for (const s of [-1, 1]) {
    const sack = b.at(s * 0.22, 0, 0.03, s * 0.4);
    sack.mesh(shapes.sphere(0.18, 11, 8).scale(1, 1.25, 0.85), H.dressed, shaded(0xb09a72, -0.2, 0.2, 0.3)).position.y = 0.2;
    sack.mesh(shapes.cone(0.09, 0.14, 9, 1, true).rotateX(Math.PI), H.dressed, 0xa08a62).position.y = 0.47;
  }
}

/** Straw laid down a slope (long, deep) from its foot's corner, x along it, y up it, z out of it: strips a hand's
 *  breadth in courses, each strip its own length, lift and colour, its foot over the course below. */
function thatched(long: number, deep: number, rng: Rng, course = 0.3): Geometry {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], colour: number[] = [], index: number[] = [], tone = new Color();
  const rows = Math.ceil(deep / course), each = 0.034;
  for (let row = 0; row < rows; row++) for (let u = 0; u < long; u += each) {
    const foot = Math.max(-0.05, row * course - rng() * 0.075), top = Math.min(deep, (row + 1) * course + 0.05), lift = 0.03 + rng() * 0.022, lean = (rng() - 0.5) * 0.02;
    tone.set(THATCH[Math.floor(rng() * THATCH.length)]).multiplyScalar(0.8 + rng() * 0.3);
    const first = at.length / 3, cut = rng();
    for (const [x, y, z, shade] of [[u + lean, foot, lift, 0.98], [u + lean + each * 1.15, foot + (rng() - 0.5) * 0.02, lift - 0.006, 0.9], [u + each * 1.15, top, 0.008, 0.74], [u, top, 0.012, 0.8]]) {
      at.push(x, y, z);
      normal.push((rng() - 0.5) * 0.3, 0.12, 0.95);
      uv.push(cut, y * 0.05);
      colour.push(tone.r * shade, tone.g * shade, tone.b * shade);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('normal', floats(normal, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('color', floats(colour, 3));
  g.setIndex(index);
  return g.toNonIndexed();
}

/** The roof: oak ribs a little out of true, leaded panes between them on the sunny slope, thatch on the other, its ridge
 *  rolled over and pinned with hazel. */
function roof(b: Blocks, H: HouseMats, rng: Rng): void {
  const { halfX: X, halfZ: Z, eaves, ridge } = SHED, over = 0.26, rise = ridge - eaves, foot = eaves - rise * over / Z;
  const run = Z + over, long = X * 2 + 0.5, deep = Math.hypot(run, ridge - foot), pitch = Math.atan2(ridge - foot, run);
  /** a slope's own frame: x along it, y up it, z out of it, its foot's middle the origin */
  const slope = (s: number): Blocks => {
    const at = b.at(0, foot, s * run, s > 0 ? 0 : Math.PI);
    at.g.rotation.order = 'YXZ';
    at.g.rotation.x = -(Math.PI / 2 - pitch);
    return at;
  };
  const sunny = slope(1), ribs = 6;
  for (let k = 0; k <= ribs; k++) {
    const x = -long / 2 + 0.05 + k * (long - 0.1) / ribs, off = (): number => (rng() - 0.5) * 0.035;
    const middle = v(x + off(), deep * 0.5, -0.02 + off());
    bar(sunny, H, v(x + off(), -0.05, 0), middle, 0.042, OAK);
    bar(sunny, H, middle, v(x + off(), deep - 0.02, 0), 0.038, OAK);
    if (k === ribs) continue;
    const w = (long - 0.1) / ribs - 0.05;
    for (const half of [0, 1]) pane(sunny, x + (w + 0.05) / 2, 0.07 + half * (deep - 0.14) / 2, w, (deep - 0.2) / 2);
  }
  for (const y of [0.03, deep / 2 - 0.01]) sunny.box(long, 0.07, 0.075, 0, y, 0, H.oak);
  // (the thatch: a thick bed in courses, straw laid down it, longer over the eave)
  const shady = slope(-1), thick = 0.17, wide = long + 0.12;
  const bed = shady.mesh(shapes.box(wide, deep + 0.1, thick), H.dressed, shaded(UNDER, -deep / 2, deep * 0.1, 0.35));
  bed.position.set(0, deep / 2 - 0.05, thick * 0.35);
  const face = thick * 0.85;
  shady.mesh(thatched(wide, deep + 0.12, rng), H.dressed).position.set(-wide / 2, -0.1, face);
  const loose = straws(220, 0.2, THATCH, (r) => ({ root: v((r() - 0.5) * wide, r() * 0.08, r() * thick), way: v((r() - 0.5) * 0.2, -1, (r() - 0.3) * 0.2) }), rng);
  shady.mesh(loose, H.dressed).castShadow = false;
  for (let k = 0; k <= 6; k++) bar(shady, H, v(-long / 2 + 0.1 + k * (long - 0.2) / 6, 0, -0.06), v(-long / 2 + 0.1 + k * (long - 0.2) / 6, deep, -0.06), 0.035, OAK, false);
  // (its two ends, the straw's cut side)
  for (const s of [-1, 1]) {
    const cut = straws(170, 0.24, THATCH, (r) => ({ root: v(s * (long / 2 + 0.055), r() * deep, r() * thick * 0.8 - 0.01), way: v(s * 0.12, -1, 0) }), rng);
    shady.mesh(cut, H.dressed).castShadow = false;
  }
  const roll = shapes.cylinder(0.15, 0.15, long + 0.16, 12, 14).rotateZ(Math.PI / 2);
  b.mesh(roll, H.dressed, shaded(UNDER, -0.15, 0.1, 0.4)).position.set(0, ridge + 0.02, -0.03);
  for (const s of [-1, 1]) {
    // (cut straw folded over it, down each side)
    const tilt = s > 0 ? 0.92 : 0.95, up = v(0, Math.sin(tilt), -s * Math.cos(tilt)), out = v(0, Math.cos(tilt), s * Math.sin(tilt));
    const fold = b.mesh(thatched(long + 0.16, 0.34, rng, 0.36), H.dressed);
    fold.geometry.applyMatrix4(new Mat4().makeBasis(v(s, 0, 0), up, out).setPosition(v(-s * (long / 2 + 0.08), ridge + 0.02, -0.03).addScaledVector(up, -0.31).addScaledVector(out, 0.15)));
    fold.castShadow = false;
    // (the hazel over it: two rods along, and a lattice between them)
    const rod = (down: number): Vec3 => v(0, ridge + 0.02, -0.03).addScaledVector(up, -down).addScaledVector(out, 0.205), top = rod(0.05), low = rod(0.25);
    for (const at of [top, low]) bar(b, H, v(-long / 2 - 0.05, at.y, at.z), v(long / 2 + 0.05, at.y, at.z), 0.012, HAZEL, false);
    for (let k = 0; k < 12; k++) {
      const x = -long / 2 + k * long / 12, turn = k % 2;
      bar(b, H, v(x, (turn ? top : low).y, (turn ? top : low).z), v(x + long / 12, (turn ? low : top).y, (turn ? low : top).z), 0.009, HAZEL, false);
    }
  }
  // (a trough of split log along the thatch's eave, to the butt)
  const trough = shapes.cylinder(0.06, 0.06, long - 0.1, 8, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2);
  b.mesh(trough, H.dressed, DARK).position.set(0, foot - 0.1, -(run + 0.06));
}

/** The greenhouse, its middle the frame's: walls, glass, roof, door stood open, and all that's in it. */
export function pottingShed(b: Blocks, H: HouseMats, lamp: { glass: Material; iron: Material }): void {
  const { halfX: X, halfZ: Z, sill, eaves, ridge, door } = SHED, rng = mulberry(77), crooked = (): number => (rng() - 0.5) * 0.03;
  // two long sides: stone to the benches' height, oak on it, two lights of leaded panes to a bay
  for (const s of [-1, 1]) {
    const side = b.at(0, 0, s * Z, s > 0 ? 0 : Math.PI), bays = 4;
    rubble(side, H, -X, X, () => sill, rng);
    side.box(X * 2 + 0.1, 0.09, THICK + 0.04, 0, sill, 0, H.oak);
    side.box(X * 2 + 0.36, 0.13, 0.15, 0, eaves - 0.07, 0, H.oak);
    const low = sill + 0.09, tall = eaves - 0.07 - low;
    for (let k = 0; k <= bays; k++) {
      const x = -X + 0.06 + k * (X * 2 - 0.12) / bays;
      const post = side.box(0.11 + rng() * 0.02, tall, 0.12, x, low, 0, H.oak);
      post.rotation.z = crooked();
      if (k === bays) continue;
      const w = (X * 2 - 0.12) / bays, middle = x + w / 2;
      side.box(0.045, tall, 0.06, middle, low, 0, H.oak).rotation.z = crooked();
      for (const e of [-1, 1]) pane(side, middle + e * w / 4, low, w / 2 - 0.05, tall);
      for (const e of [-1, 1]) bar(side, H, v(middle + e * w * 0.44, eaves - 0.3, 0.02), v(middle + e * w * 0.2, eaves - 0.06, 0.02), 0.026, OAK, false);
    }
  }
  // the far end stone to its gable, a slit of glass in it and ivy up it; the door's end stone to the plate, boards over it
  const under = (x: number): number => (ridge - eaves) * (1 - Math.abs(x) / Z);
  const far = b.at(X, 0, 0, Math.PI / 2);
  rubble(far, H, -Z - 0.12, Z + 0.12, (x) => eaves + Math.max(0, under(x)) - 0.06, rng);
  far.box(0.4, 0.62, 0.03, 0, 1.75, THICK / 2 + 0.035, H.oak);
  const slit = far.at(0, 1.8, THICK / 2 + 0.055);
  slit.trim(0.3, 0.52, 0.004, 0, 0, -0.004, H.dressed, 0x26302a);
  pane(slit, 0, 0, 0.3, 0.52);
  ivy(far.at(-0.75, 0, THICK / 2 + 0.05), H, 1.1, 2.1, 90, rng);
  const near = b.at(-X, 0, 0, -Math.PI / 2);
  for (const e of [-1, 1]) {
    rubble(near, H, e > 0 ? door + 0.04 : -Z - 0.12, e > 0 ? Z + 0.12 : -door - 0.04, () => eaves - 0.1, rng);
    near.box(0.13, eaves - 0.1, THICK + 0.02, e * door, 0, 0, H.oak);
  }
  near.box(Z * 2 + 0.1, 0.16, THICK - 0.04, 0, eaves - 0.1, 0, H.oak);
  boarded(near, H, Z * 2 - 0.1, eaves + 0.05, 0.05, 13, (x) => Math.max(0.05, under(x) - 0.06), rng, BOARDS);
  ivy(near.at(1.08, 0, THICK / 2 + 0.05), H, 0.6, 1.5, 45, rng);
  // (the gable framed: a king post and a strut either side of it)
  bar(near, H, v(0, eaves, 0.1), v(0, ridge - 0.12, 0.1), 0.05, OAK);
  for (const e of [-1, 1]) bar(near, H, v(e * 0.1, eaves + 0.05, 0.1), v(e * Z * 0.46, eaves + under(Z * 0.46) - 0.08, 0.1), 0.036, OAK, false);
  // (its corners' long stones, laid the one way and the other)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let k = 0, y = 0; y < eaves - 0.16; k++) {
    const high = Math.min(0.17 + rng() * 0.05, eaves - 0.1 - y), along = k % 2, w = along ? 0.44 : 0.37, d = along ? 0.37 : 0.44;
    if (y > sill && !along) { y += high; continue; }
    const stone = b.box(w, high - 0.015, d, sx * (X + 0.19 - w / 2), y, sz * (Z + 0.19 - d / 2), H.dressed, new Color(RUBBLE[Math.floor(rng() * RUBBLE.length)]).multiplyScalar(0.78 + rng() * 0.16).getHex());
    stone.rotation.y = (rng() - 0.5) * 0.04;
    stone.castShadow = false;
    y += high;
  }
  roof(b, H, rng);
  // its door of three boards on two battens, stood open against the end, on iron straps
  const hung = b.at(-X - 0.2, 0, door + 0.03, Math.PI / 2 + 0.28), wide = door * 2 - 0.06;
  boarded(hung.at(-wide / 2, 0, 0), H, wide, 0.05, 0, 4, () => eaves - 0.2, rng, [OAK, BOARD, 0x86663f]);
  for (const y of [0.35, eaves - 0.55]) {
    hung.box(wide - 0.06, 0.1, 0.03, -wide / 2, y, -0.045, H.dressed, DARK);
    hung.trim(wide * 0.7, 0.035, 0.012, -wide * 0.36, y + 0.03, 0.006, H.dressed, IRON);
  }
  // inside: a flagged floor, a bench down each side, shelves at the far end, herbs drying along a pole
  b.trim(X * 2 - 0.1, 0.025, Z * 2 - 0.1, 0, 0, 0, H.dressed, 0x857c6c);
  for (const s of [-1, 1]) bench(b.at(-0.12, 0, s * (Z - 0.42), s > 0 ? Math.PI : 0), H, X * 2 - 0.95, 20 + s);
  shelves(b.at(X - 0.32, 0, 0, -Math.PI / 2), H, 1.4, rng);
  for (const z of [-0.45, 0.45]) {
    bar(b, H, v(-X, eaves + 0.08, z), v(X, eaves + 0.08, z), 0.022, OAK, false);
    for (let k = 0; k < 6; k++) herbs(b, H, -X + 0.4 + k * 0.5 + (z > 0 ? 0.2 : 0), eaves + 0.07, z, DRIED[(k + (z > 0 ? 1 : 0)) % 4], rng);
  }
  hungLantern(b, lamp.glass, lamp.iron, -0.1, 2.2, 0);
  // a tub of flowers either side of its door
  for (const s of [-1, 1]) tub(b.at(-X - 0.42, 0, s * (Z - 0.12)), H, 0.2, 0.3, 90 + s);
}
