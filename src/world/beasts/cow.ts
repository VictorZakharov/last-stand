// The cows: a long level back with the hip bones standing out of it, a deep belly slung between short legs, a dewlap, an
// udder, a broad wet nose and a tail that ends in a switch. One's red with a white face, one dun with dark points, one
// black with white laid over her. Heavy and slow: each foot is put down and the weight let onto it after, the head
// goes with the shoulders, and she wraps her tongue round the grass and tears it, where a sheep nibbles.
import { Box3, Color, Sphere, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import type { Part } from '../../entities/models/sdf';
import { mulberry } from '../../util';
import { fbm } from '../decorCarve';
import { tinted } from '../houseKit';
import { bump, drifts, halfway, since, soft, type Lively } from './lively';
import { eyeAfar, eyeOf, fur, hoofsAfar, leaf, lipped, partsOn, pelt, ramp, rigOf, v, whole, type Joint, type Lies, type P3, type Piece, type Tones } from './pelt';
import type { Hold, Kind, Skin } from './quadruped';
import type { Pose } from '../animals';

// (sculpted as big as she is: 1.3 m at the withers, 2.2 m from her nose to her rump)
const TAIL = 8, TAIL_SEG = 0.118, TAIL_ROOT: P3 = [0, 1.235, -0.775];
const JOINTS: Joint[] = [
  ['pelvis', null, [0, 1.1, -0.55]], ['loin', 'pelvis', [0, 1.13, -0.2]], ['ribs', 'loin', [0, 1.1, 0.2]],
  ['neck', 'ribs', [0, 1.12, 0.53]], ['nape', 'neck', [0, 1.19, 0.76]], ['head', 'nape', [0, 1.27, 0.965]], ['lids', 'head', [0, 1.262, 1.075]],
  ['jaw', 'head', [0, 1.19, 1.0]], ['earL', 'head', [0.108, 1.3, 0.955]], ['earR', 'head', [-0.108, 1.3, 0.955]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`shoulder${n}`, 'ribs', [s * 0.16, 1.0, 0.44]], [`elbow${n}`, `shoulder${n}`, [s * 0.172, 0.71, 0.33]],
    [`wrist${n}`, `elbow${n}`, [s * 0.158, 0.385, 0.375]], [`paw${n}`, `wrist${n}`, [s * 0.155, 0.075, 0.39]],
    [`hip${n}`, 'pelvis', [s * 0.15, 1.05, -0.56]], [`stifle${n}`, `hip${n}`, [s * 0.19, 0.775, -0.405]],
    [`hock${n}`, `stifle${n}`, [s * 0.165, 0.5, -0.7]], [`foot${n}`, `hock${n}`, [s * 0.16, 0.075, -0.665]],
  ]),
  ...Array.from({ length: TAIL }, (_, k): Joint => [`tail${k}`, k ? `tail${k - 1}` : 'pelvis', [0, TAIL_ROOT[1], TAIL_ROOT[2] - k * TAIL_SEG]]),
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);
const EYE = { x: 0.093, y: 1.262, z: 1.075, r: 0.0265, out: 1.16, pupil: [0.78, 0.42], open: 0.62 } as const;

function bodyParts(): Part[] {
  const parts: Part[] = [
    egg('ribs', [0, 0.93, 0.26], [0.245, 0.315, 0.38], 0.12), egg('loin', [0, 0.885, -0.13], [0.33, 0.35, 0.44], 0.14),
    egg('pelvis', [0, 1.05, -0.56], [0.235, 0.215, 0.27], 0.12), egg('ribs', [0, 0.86, 0.52], [0.155, 0.24, 0.13], 0.1),
    // (her back: the ridge of it from her withers to her tail, level)
    limb('ribs', [0, 1.2, 0.42], [0, 1.19, 0.2], 0.072, 0.068, 0.12), limb('loin', [0, 1.19, 0.15], [0, 1.19, -0.25], 0.068, 0.072, 0.12), limb('pelvis', [0, 1.195, -0.3], [0, 1.2, -0.73], 0.072, 0.05, 0.12),
    limb('neck', [0, 1.06, 0.48], [0, 1.165, 0.78], 0.2, 0.142, 0.1), limb('nape', [0, 1.155, 0.75], [0, 1.25, 0.95], 0.144, 0.112, 0.06),
    limb('neck', [0, 0.9, 0.56], [0, 1.04, 0.8], 0.06, 0.035, 0.09), limb('ribs', [0, 0.66, 0.46], [0, 0.84, 0.6], 0.065, 0.07, 0.1),
  ];
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const at = (name: string): P3 => AT.get(name + n)!;
    parts.push(
      // (her hooks and her pins)
      egg('pelvis', [s * 0.19, 1.165, -0.39], [0.065, 0.04, 0.085], 0.12), egg('pelvis', [s * 0.095, 1.135, -0.785], [0.05, 0.05, 0.045], 0.06),
      egg(`shoulder${n}`, [s * 0.165, 0.94, 0.42], [0.088, 0.23, 0.16], 0.1), limb(`shoulder${n}`, [s * 0.17, 0.87, 0.4], at('elbow'), 0.11, 0.072, 0.07),
      limb(`elbow${n}`, at('elbow'), at('wrist'), 0.075, 0.046, 0.04), egg(`wrist${n}`, [s * 0.158, 0.385, 0.382], [0.053, 0.064, 0.055], 0.028),
      limb(`wrist${n}`, at('wrist'), [s * 0.155, 0.17, 0.376], 0.04, 0.034, 0.025), egg(`wrist${n}`, [s * 0.155, 0.142, 0.381], [0.045, 0.045, 0.048], 0.022),
      limb(`paw${n}`, [s * 0.155, 0.135, 0.38], [s * 0.155, 0.09, 0.4], 0.04, 0.046, 0.018),
      egg(`hip${n}`, [s * 0.168, 0.93, -0.55], [0.1, 0.235, 0.2], 0.11), limb(`hip${n}`, [s * 0.172, 0.9, -0.51], at('stifle'), 0.14, 0.088, 0.08),
      limb(`stifle${n}`, at('stifle'), at('hock'), 0.1, 0.048, 0.06), limb(`hip${n}`, [s * 0.15, 0.95, -0.69], [s * 0.168, 0.66, -0.67], 0.1, 0.045, 0.09), egg(`hock${n}`, [s * 0.165, 0.505, -0.704], [0.042, 0.06, 0.056], 0.028),
      limb(`hock${n}`, at('hock'), [s * 0.16, 0.17, -0.67], 0.044, 0.035, 0.025), egg(`hock${n}`, [s * 0.16, 0.142, -0.679], [0.045, 0.045, 0.048], 0.022),
      limb(`foot${n}`, [s * 0.16, 0.135, -0.678], [s * 0.16, 0.09, -0.658], 0.04, 0.046, 0.018),
      egg('pelvis', [s * 0.055, 0.715, -0.44], [0.085, 0.095, 0.14], 0.06),
      limb('pelvis', [s * 0.065, 0.64, -0.38], [s * 0.07, 0.575, -0.375], 0.016, 0.012, 0.016), limb('pelvis', [s * 0.06, 0.645, -0.49], [s * 0.065, 0.585, -0.492], 0.016, 0.012, 0.016),
    );
  }
  for (let k = 0; k < TAIL; k++) {
    const [x, y, z] = AT.get(`tail${k}`)!, thick = (j: number): number => (j < 1 ? 0.034 : 0.026 - 0.0015 * j);
    parts.push(limb(`tail${k}`, [x, y, z + (k ? 0 : 0.06)], [x, y, z - TAIL_SEG], thick(k), thick(k + 1), 0.015));
  }
  return parts;
}

/** Her head: broad between the eyes, dished to a wide square nose, her cheeks deep. */
function headParts(): Part[] {
  const parts: Part[] = [
    limb('nape', [0, 1.17, 0.78], [0, 1.25, 0.95], 0.138, 0.106, 0.06),
    egg('head', [0, 1.288, 1.0], [0.104, 0.092, 0.115], 0.05), limb('head', [0, 1.262, 1.06], [0, 1.105, 1.262], 0.083, 0.057, 0.05),
    egg('head', [0, 1.085, 1.292], [0.072, 0.052, 0.045], 0.03), egg('head', [0, 1.345, 0.965], [0.07, 0.035, 0.05], 0.04),
    limb('jaw', [0, 1.19, 1.0], [0, 1.06, 1.205], 0.08, 0.042, 0.04), egg('jaw', [0, 1.046, 1.245], [0.048, 0.029, 0.042], 0.02),
  ];
  for (const s of [1, -1]) parts.push(
    egg('head', [s * 0.075, 1.29, 1.062], [0.037, 0.022, 0.044], 0.026), egg('head', [s * 0.058, 1.2, 1.075], [0.038, 0.066, 0.085], 0.04),
    egg('head', [s * 0.041, 1.09, 1.31], [0.032, 0.03, 0.026], 0.016),
  );
  return parts;
}

const hoofOf = (c: Coat): number => (c.face ? 0x6b5a46 : 0x241d18);
interface Coat { hide: number; back: number; belly: number; points: number; muzzle: number; horn: number; face: boolean; laid: boolean }
const COATS: readonly Coat[] = [
  { hide: 0x4e2415, back: 0x3f1b0f, belly: 0x5a3320, points: 0x3a1a0e, muzzle: 0x96695a, horn: 0xbba988, face: true, laid: false },
  { hide: 0x80623f, back: 0x6c4f30, belly: 0x9a7f5c, points: 0x2c1e15, muzzle: 0x1e1715, horn: 0x9c8c6e, face: false, laid: false },
  { hide: 0x1e1815, back: 0x171211, belly: 0x2b211b, points: 0x120e0c, muzzle: 0x3a2d29, horn: 0xa89a7c, face: false, laid: true },
];

function coatOf(c: Coat): Tones {
  const [hide, back, belly, points, muzzle] = [c.hide, c.back, c.belly, c.points, c.muzzle].map((h) => new Color(h)), white = new Color(0xbfb39b), pink = new Color(0x9c6f60), mud = new Color(0x4d3c28);
  return ({ x, y, z }, normal, into) => {
    const ax = Math.abs(x), wander = fbm(x * 4.5 + 5, y * 4.5, z * 4.5, 3) - 0.5;
    into.copy(hide).lerp(back, ramp(0, 0.8, normal.y) * 0.8).lerp(belly, ramp(0.0, -0.8, normal.y) * ramp(1.0, 0.75, y));
    let pale = 0;
    if (c.face) {
      // (a white face, breast, belly and socks, as a Hereford's)
      const head = ramp(0.93, 1.0, z + (y - 1.2) * 0.35 + wander * 0.1), breast = ramp(0.8, 0.68, y + wander * 0.22 - ramp(0.35, 0.6, z) * 0.28), sock = ramp(0.4, 0.33, y + wander * 0.16);
      const crest = ramp(0.06, 0.035, ax + wander * 0.05) * ramp(1.17, 1.2, y) * ramp(0.3, 0.42, z) * (z < 0.95 ? 1 : 0);
      pale = Math.max(head, breast, sock, crest, y < 1.25 && z < TAIL_ROOT[2] - 0.55 ? 1 : 0);
    } else if (c.laid) {
      const at = fbm(x * 1.5 + 11.3 + z * 0.3, y * 1.35 + 3.1, z * 1.25 + 7.7, 3) + (ax > 0.1 ? Math.sign(x) * 0.035 : 0);
      pale = Math.max(ramp(0.515, 0.53, at + wander * 0.05) * (z > 0.85 ? 0 : 1), ramp(0.42, 0.36, y + wander * 0.1), ramp(0.036, 0.024, ax + wander * 0.03 - ramp(1.28, 1.34, y) * 0.02) * ramp(0.99, 1.02, z), z < TAIL_ROOT[2] - 0.6 ? 1 : 0);
    } else {
      // (dark at her points: face, knees, tail; pale round her nose and her eyes)
      into.lerp(points, Math.max(0.75 * ramp(0.52, 0.25, y + wander * 0.2), 0.62 * ramp(1.02, 1.16, z + wander * 0.1), 0.35 * ramp(0.65, 0.95, z), z < TAIL_ROOT[2] - 0.5 ? 0.9 : 0));
      if (z > 1.2) into.lerp(white, ramp(0.05, 0.022, Math.abs(z - 1.262 + (y - 1.09) * 0.5)) * 0.75);
    }
    into.lerp(white, pale);
    if (z > 1.2) into.lerp(muzzle, ramp(1.278, 1.3, z - (y - 1.09) * 0.25));
    const eye = z > 0.95 ? Math.hypot((ax - EYE.x) * 0.6, y - EYE.y, z - EYE.z) : 1;
    if (eye < 0.045) into.lerp(c.face ? pink : points, ramp(0.043, 0.031, eye) * 0.8);
    // (her udder bare skin; mud splashed up her legs and dried on her thighs)
    if (z < -0.28 && z > -0.62 && y < 0.72 && ax < 0.145) into.lerp(pink, ramp(0.73, 0.68, y) * ramp(0.15, 0.13, ax));
    into.lerp(mud, 0.55 * ramp(0.3, 0.1, y + wander * 0.25) + 0.3 * ramp(0.08, 0.2, wander) * ramp(-0.45, -0.7, z) * ramp(1.0, 0.8, y));
    into.multiplyScalar(0.86 + 0.28 * fbm(x * 38, y * 15, z * 38, 2));
  };
}

const lies: Lies = ({ y, z }, up, flow) => {
  if (y < 0.3 || (z > 1.02 && y > 1.0)) return null;
  flow.y = -1;
  flow.z = -0.7;
  if (z < TAIL_ROOT[2] - 0.05 && y > 1.1) { flow.y = 0; flow.z = -1; return { long: 0.05, stands: 0.12, wide: 0.1 }; }
  return { long: z > 0.6 && y < 1 ? 0.036 : up.y < -0.3 ? 0.04 : 0.022, stands: 0.1, wide: 0.13, varies: 0.1, flat: true };
};

/** Her horns, ears, eyes, nostrils, lips and hooves, the curls on her poll, and the switch of her tail. */
function features(c: Coat, seed: number): Piece[] {
  const pieces: Piece[] = [], rng = mulberry(seed), horn = new Color(c.horn), tip = new Color(0x2c241c), hide = new Color(c.hide), white = new Color(0xbfb39b), points = new Color(c.points), hoof = new Color(hoofOf(c));
  const add = (bone: string, geometry: Geometry): void => { pieces.push({ bone, geometry }); };
  for (const s of [1, -1]) {
    const spine = [[0.05, 1.345, 0.965], [0.1, 1.362, 0.962], [0.165, 1.37, 0.972], [0.222, 1.392, 1.005], [0.252, 1.44, 1.04], [0.25, 1.492, 1.058]].map(([x, y, z]) => v(s * x, y, z));
    add('head', tinted(taperTube(spine, (t) => 0.034 * (1 - t) ** 0.6 * (1 + 0.03 * Math.sin(t * 90) * (1 - t) ** 2) + 0.004, 34, 12),
      (x, y, z, into) => into.copy(horn).lerp(tip, ramp(1.43, 1.485, y)).multiplyScalar(0.82 + 0.3 * fbm(x * 60, y * 60, z * 60, 2))));
    const out = c.face ? hide : c.laid ? hide : points, ear = [[0.095, 1.302, 0.955], [0.165, 1.302, 0.935], [0.235, 1.276, 0.93], [0.288, 1.236, 0.942]].map(([x, y, z]) => v(s * x, y, z)), bone = s > 0 ? 'earL' : 'earR';
    for (const g of leaf(ear, (t) => 0.056 * Math.sqrt(1 - t ** 2.5) * (0.5 + 0.72 * Math.sin(Math.min(1, t * 1.35 + 0.2) * 1.57) ** 2) + 0.003, v(0, -0.3, 1), 1.05,
      (_x, _y, _z, into) => into.copy(out), (x, _y, _z, into) => into.set(0xb88a78).lerp(out, ramp(0.18, 0.28, Math.abs(x)) * 0.75))) add(bone, g);
    // (hair fringing its lower edge)
    for (let k = 0; k < 26; k++) {
      const t = 0.12 + rng() * 0.78, x = 0.1 + t * 0.18, from = v(s * x, 1.285 - t * 0.06 - 0.028 * Math.sin(t * 3), 0.95), to = from.clone().add(v(s * (rng() * 0.03 - 0.006), -0.018 - rng() * 0.024, 0.004 + rng() * 0.014));
      add(bone, tinted(taperTube([from, from.clone().lerp(to, 0.5).add(v(0, 0, 0.006)), to], (q) => 0.0034 * (1 - q) + 0.0004, 3, 3), (_x, _y, _z, into) => into.copy(out)));
    }
    pieces.push(...eyeOf(s, EYE, 0x3a2416, c.face ? 0xcdbba4 : c.laid ? c.hide : 0x5a4028));
    add('head', tinted(shapes.sphere(1, 10, 8).scale(0.0115, 0.0165, 0.009).rotateZ(s * 0.85).translate(s * 0.0405, 1.097, 1.3315), 0x0d0909));
    add('head', tinted(taperTube([v(0, 1.055, 1.322), v(s * 0.035, 1.05, 1.312), v(s * 0.058, 1.062, 1.272), v(s * 0.062, 1.085, 1.215)], (t) => 0.0045 * (1 - t * 0.5), 10, 5), c.face ? 0x5a3a30 : 0x080606));
    for (const [bone, x, z] of [[s > 0 ? 'pawL' : 'pawR', s * 0.155, 0.4], [s > 0 ? 'footL' : 'footR', s * 0.16, -0.655]] as const) for (const k of [-1, 1]) {
      const toe = shapes.cylinder(0.0265, 0.0345, 0.088, 13, 3).scale(1, 1, 1.72).translate(x + k * 0.0305, 0.044, z + 0.01), at = toe.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const ahead = Math.max(0, at.getZ(i) - z) / 0.07, low = 1 - at.getY(i) / 0.088;
        at.setXYZ(i, at.getX(i) - k * ahead * 0.01 * low, at.getY(i), at.getZ(i) + ahead * low * 0.022);
      }
      toe.computeVertexNormals();
      add(bone, tinted(toe, (_x, y, _z, into) => into.copy(hoof).multiplyScalar(0.75 + 0.22 * Math.sin(y * 210) + y * 4)));
      add(bone, tinted(shapes.sphere(1, 7, 5).scale(0.012, 0.019, 0.015).translate(x + k * 0.024, 0.128, z - 0.06), hoof.getHex()));
    }
  }
  const curls = new Color(c.face ? 0xbfb39b : c.back);
  for (let k = 0; k < 46; k++) {
    const a = rng() * 6.28, r = Math.sqrt(rng()), x = Math.cos(a) * r * 0.062, z = 1.0 + Math.sin(a) * r * 0.05, from = v(x, 1.372 - Math.abs(x) * 0.25 - (z - 0.97) ** 2 * 5, z), to = from.clone().add(v(x * 0.5 + (rng() - 0.5) * 0.03, -0.018, 0.05 + rng() * 0.03));
    const tone = curls.clone().multiplyScalar(0.75 + rng() * 0.45);
    add('head', tinted(taperTube([from, from.clone().lerp(to, 0.45).add(v(0, 0.022, 0)), to], (t) => 0.0078 * (1 - t) + 0.0006, 4, 4), (_x, _y, _z, into) => into.copy(tone)));
  }
  // (the switch: long hair from the tail's last two joints, hung past its end)
  const tuft = c.face || c.laid ? white : points, end = TAIL_ROOT[2] - (TAIL - 1.6) * TAIL_SEG;
  for (let k = 0; k < 90; k++) {
    const a = rng() * 6.28, along = rng(), x = Math.cos(a) * 0.015, y = TAIL_ROOT[1] + Math.sin(a) * 0.015, from = v(x, y, end - along * 0.15), long = 0.19 + rng() * 0.1, tone = tuft.clone().multiplyScalar(0.7 + rng() * 0.5);
    add(`tail${TAIL - (along > 0.35 ? 1 : 2)}`, tinted(taperTube([from, v(x * (2 + rng() * 1.6), TAIL_ROOT[1] + (y - TAIL_ROOT[1]) * (2 + rng() * 1.6), from.z - long * 0.45), v(x * 1.3, TAIL_ROOT[1] + (y - TAIL_ROOT[1]) * 1.3, from.z - long)], (t) => 0.0052 * (1 - t) ** 0.6 + 0.0005, 4, 3), (_x, _y, _z, into) => into.copy(tone)));
  }
  return pieces;
}

/** A cow of coat `k` made: as she's seen near by, and from across a meadow. */
export function* cowSkin(k: number): Generator<void, Skin, undefined> {
  const c = COATS[k % COATS.length], tones = coatOf(c), n = JOINTS.length, parts = bodyParts(), head = headParts(), bits = features(c, 131 + k);
  const box = new Box3(v(-0.38, 0.05, -1.78), v(0.38, 1.4, 1.1)), face = new Box3(v(-0.17, 0.98, 0.84), v(0.17, 1.42, 1.37));
  const body = yield* pelt(parts, box, 0.024, tones, n, undefined, RIG);
  yield;
  const mouth = (g: Geometry): Geometry => lipped(g, RIG, [1.041, 1.315], [1.074, 1.215], 0.01), skull = mouth(yield* pelt(head, face, 0.0125, tones, n, undefined, RIG));
  yield;
  const near = whole([{ geometry: body }, { geometry: skull }, { geometry: fur(body, 6200, 81 + k, lies) }, ...bits], RIG);
  yield;
  const apart = bits.filter(({ bone, geometry }, i) => bone?.startsWith('ear') ? geometry.attributes.position.count > 60 : geometry.attributes.position.count > 1400 || (bone?.startsWith('tail') && i % 3 === 0));
  const hooves = hoofsAfar([1, -1].flatMap((s) => [[s > 0 ? 'pawL' : 'pawR', s * 0.155, 0.42], [s > 0 ? 'footL' : 'footR', s * 0.16, -0.635]] as const), 0.067, 0.105, hoofOf(c));
  const far = whole([{ geometry: mouth(yield* pelt([...parts, ...head], new Box3(box.min, v(0.38, 1.42, 1.37)), 0.043, tones, n, undefined, RIG)) }, ...apart, ...hooves, eyeAfar(1, EYE, 0x3a2416), eyeAfar(-1, EYE, 0x3a2416)], RIG);
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.85, -0.05), 1.75);
  return { near, far, cells: [0.07, 0.115] };
}

const even = (n: number): number[] => Array.from({ length: TAIL }, () => n);
const STAND: Hold = {
  y: 1.09, z: -0.55, pelvis: 0.01, loin: -0.01, ribs: 0, neck: 0.16, head: 0.06, front: 0.395, wrist: 0, hind: -0.69, hock: 0, spread: 0, lids: 0.2,
  yaw: even(0), rise: [-0.95, -1.42, -1.54, -1.56, -1.57, -1.57, -1.57, -1.57],
};
// (on her knees, her haunches as high as they stand)
const KNELT: Hold = { ...STAND, y: 1.03, pelvis: 0.37, loin: 0.42, ribs: 0.44, neck: 0.5, head: 0.22, front: 0.44, wrist: -1.52, hind: -0.66, lids: 0.25 };

/** What she does of herself: sweeps her tongue round the grass and tears it with a swing of her head; grinds the cud
 *  slowly, wide to one side, and stops to swallow; flaps an ear; and throws her tail up over one flank and the other. */
function lives(now: Pose, t: number, { lie, feed, walk }: { lie: number; feed: number; walk: number }): Lively {
  const bites = t * 0.82 + 0.3 * Math.sin(t * 0.37), p = bites - Math.floor(bites), chew = now.chew ?? 0, hark = now.hark ?? 0, shake = now.shake ?? 0;
  const mouthful = feed * soft((Math.sin(t * 0.31) + Math.sin(t * 0.19 + 2.1) - 1.15) * 4), crops = feed * (1 - mouthful), side = Math.floor(bites / 7) % 2 ? 1 : -1;
  const reach = bump(p, 0, 0.5) * crops, tears = bump(p, 0.45, 0.95) * crops;
  // (the cud: round and round for the most of a minute, then still while one goes down and the next comes up)
  const cud = (t * 0.021) % 1, still = 1 - soft((cud - 0.9) * 40) + soft((cud - 0.97) * 40), swallow = bump(cud, 0.91, 0.985), grinds = Math.max(chew * still, mouthful), round = t * 6.1 + 0.4 * Math.sin(t * 0.6);
  const ear = (salt: number): number => { const last = since(t, 3.1, 0.66, salt); return last && last.ago < 0.75 ? Math.sin(last.ago * 21) * (1 - last.ago / 0.75) * (0.5 + 0.22 * (last.which % 3)) : 0; };
  const left = ear(21), right = ear(57), turns = 0.14 * drifts(t, 4.3, 0.6, 8);
  // (her tail: thrown to one side, then across to the other, its end a beat behind its root)
  const last = since(t, 4.6, 0.8, 33), thrown = (late: number): number => {
    if (!last) return 0;
    const ago = last.ago - late, way = last.which % 2 ? 1 : -1, strokes = 2 + (((last.which % 3) + 3) % 3);
    return ago <= 0 || ago > strokes * 0.62 ? 0 : way * Math.sin(ago / 0.62 * Math.PI) * (1 - 0.22 * ago);
  };
  const shakes = Math.sin(t * 27) * shake;
  return {
    neck: -0.05 * tears - 0.2 * mouthful - 0.07 * hark - 0.06 * swallow * chew + 0.02 * crops * Math.sin(t * 0.5), head: 0.07 * reach - 0.12 * tears - 0.12 * mouthful - 0.06 * hark - 0.09 * swallow * chew + 0.014 * grinds * Math.sin(round),
    yaw: crops * (0.22 * drifts(t, 5.5, 1.8, 3) + side * (0.13 * tears - 0.1 * reach)), roll: crops * side * (0.12 * tears - 0.06 * reach), jaw: 0.12 * reach + grinds * 0.045 * (1 + Math.cos(round)), grind: grinds * 0.15 * Math.sin(round) + side * 0.06 * tears,
    shiver: shakes * 0.2,
    earL: [-0.14 - 0.1 * walk + left * 0.8 + 0.26 * hark + 0.4 * shakes, 0.5 * hark + turns + left * 0.25, left * 0.3],
    earR: [-0.14 - 0.1 * walk + right * 0.8 + 0.26 * hark - 0.4 * shakes, 0.5 * hark - turns * 0.7 + right * 0.25, right * 0.3],
    swing: (k) => (thrown(k * 0.075) * (0.34 + 0.115 * k) * (1 - 0.6 * lie) + (0.05 + 0.04 * walk) * Math.sin(t * 0.9 - k * 0.45)), lifts: 0.34 * Math.abs(thrown(0)) * (1 - lie),
  };
}

export const COW: Kind = {
  rig: RIG, size: 1, head: 1, unit: 4.2, stride: 1.42, pace: 0.62, planted: 0.68, lift: 0.085, supple: 0.72, lids: 1.45, flop: 0.16,
  gait: { nods: 0.13, surge: 0.014, barrel: 0.024, folds: 0.62, flicks: 0, level: 1, heels: 0.25, tucks: 0.92 },
  holds: {
    stand: STAND, sit: STAND, stretch: { ...STAND, y: 1.1, pelvis: 0.1, loin: 0.13, ribs: 0.06, neck: -0.12, head: -0.25, front: 0.52, wrist: 0.1, hind: -0.84, lids: 0.6 },
    walk: { ...STAND, y: 1.08, neck: 0.36, head: 0.2 },
    lie: { y: 0.5, z: -0.55, pelvis: -0.05, loin: -0.05, ribs: 0, neck: 0.12, head: 0.1, front: 0.56, wrist: -1.57, hind: -0.16, hock: 1.5, spread: 0.07, lids: 0.42, yaw: [0.1, 0.2, 0.3, 0.6, 0.95, 1.3, 1.55, 1.7], rise: [-1.05, -1.42, -1.45, -1.3, -0.6, -0.15, 0, 0] },
    feed: { ...STAND, y: 1.06, z: -0.57, pelvis: 0.11, loin: 0.19, ribs: 0.32, neck: 1.92, head: 0.98, front: 0.47, wrist: 0.12, hind: -0.7, lids: 0.34 },
  },
  waves: { tip: 0.2, root: 0.1, lags: 1.3, laid: 0.3 }, lives,
};
COW.holds.kneel = halfway(KNELT, STAND);
