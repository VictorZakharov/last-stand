// The village's goats: a deep barrel on fine legs, withers and hips standing up out of the back, a shaggy skirt, ringed
// horns swept back, ears out sideways, a beard and a bell. One walks, grazes, chews the cud, lies with its legs folded
// under it and looks about with a slot of a pupil.
import { Box3, Color, Geometry, Sphere, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import type { Part } from '../../entities/models/sdf';
import { mulberry } from '../../util';
import { fbm } from '../decorCarve';
import { tinted } from '../houseKit';
import { eyeOf, fur, leaf, partsOn, pelt, ramp, rigOf, v, whole, type Joint, type Lies, type P3, type Piece, type Tones } from './pelt';
import type { Hold, Kind, Skin } from './quadruped';

/** its joints as it stands: its knees half way up its forelegs, its feet its hooves */
const TAIL = 4, TAIL_SEG = 0.036, TAIL_ROOT: P3 = [0, 0.585, -0.365];
const JOINTS: Joint[] = [
  ['pelvis', null, [0, 0.53, -0.25]], ['loin', 'pelvis', [0, 0.545, -0.08]], ['ribs', 'loin', [0, 0.53, 0.085]],
  ['neck', 'ribs', [0, 0.525, 0.235]], ['nape', 'neck', [0, 0.645, 0.3]], ['head', 'nape', [0, 0.765, 0.36]], ['lids', 'head', [0, 0.7915, 0.4]],
  ['jaw', 'head', [0, 0.74, 0.385]], ['earL', 'head', [0.045, 0.8, 0.352]], ['earR', 'head', [-0.045, 0.8, 0.352]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`shoulder${n}`, 'ribs', [s * 0.074, 0.5, 0.2]], [`elbow${n}`, `shoulder${n}`, [s * 0.08, 0.362, 0.155]],
    [`wrist${n}`, `elbow${n}`, [s * 0.076, 0.198, 0.176]], [`paw${n}`, `wrist${n}`, [s * 0.075, 0.032, 0.183]],
    [`hip${n}`, 'pelvis', [s * 0.066, 0.51, -0.25]], [`stifle${n}`, `hip${n}`, [s * 0.088, 0.36, -0.175]],
    [`hock${n}`, `stifle${n}`, [s * 0.078, 0.232, -0.33]], [`foot${n}`, `hock${n}`, [s * 0.077, 0.032, -0.302]],
  ]),
  ...Array.from({ length: TAIL }, (_, k): Joint => [`tail${k}`, k ? `tail${k - 1}` : 'pelvis', [0, TAIL_ROOT[1], TAIL_ROOT[2] - k * TAIL_SEG]]),
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);
// (its pupil a slot laid level)
const EYE = { x: 0.0445, y: 0.7915, z: 0.4, r: 0.0138, out: 1.12, pupil: [0.68, 0.24], open: 0.8 } as const;

function bodyParts(): Part[] {
  const parts: Part[] = [
    egg('ribs', [0, 0.468, 0.105], [0.112, 0.152, 0.18], 0.06), egg('loin', [0, 0.452, -0.075], [0.146, 0.156, 0.2], 0.07),
    egg('pelvis', [0, 0.505, -0.25], [0.1, 0.115, 0.125], 0.06), egg('ribs', [0, 0.465, 0.235], [0.08, 0.115, 0.06], 0.045),
    egg('ribs', [0, 0.598, 0.165], [0.034, 0.042, 0.085], 0.05), egg('loin', [0, 0.597, -0.05], [0.03, 0.02, 0.2], 0.05),
    limb('neck', [0, 0.51, 0.215], [0, 0.645, 0.3], 0.092, 0.066, 0.05), limb('nape', [0, 0.635, 0.295], [0, 0.762, 0.358], 0.067, 0.049, 0.03),
  ];
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const at = (name: string): P3 => AT.get(name + n)!;
    parts.push(
      egg('pelvis', [s * 0.058, 0.6, -0.225], [0.026, 0.022, 0.036], 0.04), egg('pelvis', [s * 0.036, 0.565, -0.355], [0.022, 0.024, 0.024], 0.03),
      egg(`shoulder${n}`, [s * 0.076, 0.45, 0.19], [0.042, 0.1, 0.07], 0.045), limb(`shoulder${n}`, [s * 0.078, 0.44, 0.18], at('elbow'), 0.047, 0.031, 0.03),
      limb(`elbow${n}`, at('elbow'), at('wrist'), 0.0325, 0.0215, 0.015), egg(`wrist${n}`, [s * 0.076, 0.199, 0.179], [0.0245, 0.029, 0.0255], 0.012),
      limb(`wrist${n}`, at('wrist'), [s * 0.075, 0.075, 0.177], 0.0195, 0.0165, 0.01), egg(`wrist${n}`, [s * 0.075, 0.066, 0.179], [0.0205, 0.0205, 0.022], 0.01),
      limb(`paw${n}`, [s * 0.075, 0.062, 0.179], [s * 0.075, 0.042, 0.187], 0.018, 0.0205, 0.008),
      egg(`hip${n}`, [s * 0.076, 0.45, -0.235], [0.048, 0.105, 0.086], 0.05), limb(`hip${n}`, [s * 0.078, 0.44, -0.225], at('stifle'), 0.063, 0.04, 0.035),
      limb(`stifle${n}`, at('stifle'), at('hock'), 0.04, 0.0215, 0.02), egg(`hock${n}`, [s * 0.078, 0.234, -0.331], [0.02, 0.027, 0.0255], 0.012),
      limb(`hock${n}`, at('hock'), [s * 0.077, 0.075, -0.309], 0.0205, 0.0165, 0.01), egg(`hock${n}`, [s * 0.077, 0.066, -0.308], [0.0205, 0.0205, 0.022], 0.01),
      limb(`foot${n}`, [s * 0.077, 0.062, -0.307], [s * 0.077, 0.042, -0.299], 0.018, 0.0205, 0.008),
    );
  }
  const stub = [0.021, 0.026, 0.025, 0.017, 0.006];
  for (let k = 0; k < TAIL; k++) {
    const [x, y, z] = AT.get(`tail${k}`)!;
    parts.push(limb(`tail${k}`, [x, y, z + (k ? 0 : 0.03)], [x, y, z - TAIL_SEG], stub[k], stub[k + 1], 0.01));
  }
  return parts;
}

/** Its head: a long wedge, straight along its nose, its cheeks flat, its lips soft at the end. */
function headParts(): Part[] {
  const parts: Part[] = [
    limb('nape', [0, 0.65, 0.302], [0, 0.762, 0.358], 0.062, 0.0485, 0.03),
    egg('head', [0, 0.795, 0.377], [0.0475, 0.0465, 0.0545], 0.02), limb('head', [0, 0.785, 0.405], [0, 0.7235, 0.503], 0.0395, 0.0245, 0.02),
    egg('head', [0, 0.7185, 0.5115], [0.0265, 0.0215, 0.0215], 0.01), limb('jaw', [0, 0.748, 0.395], [0, 0.703, 0.476], 0.034, 0.0185, 0.018),
    egg('jaw', [0, 0.6985, 0.489], [0.0185, 0.0135, 0.0185], 0.008),
  ];
  for (const s of [1, -1]) parts.push(
    egg('head', [s * 0.0365, 0.803, 0.394], [0.0165, 0.0105, 0.019], 0.012), egg('head', [s * 0.026, 0.758, 0.413], [0.0165, 0.028, 0.034], 0.016),
    egg('head', [s * 0.0135, 0.7175, 0.519], [0.011, 0.0105, 0.0125], 0.006),
  );
  return parts;
}

const COATS = [
  { back: 0xe4dac6, side: 0xd8ccb3, belly: 0xb9aa8d, dark: 0x6b5844, face: 0xcbbca0, horn: 0x8a7a62, saddle: false },
  { back: 0x7a4d2e, side: 0x8c5b38, belly: 0x4a3122, dark: 0x241814, face: 0x6b432a, horn: 0x5a4c3d, saddle: true },
];
type Coat = typeof COATS[number];

function coatOf(c: Coat): Tones {
  const back = new Color(c.back), side = new Color(c.side), belly = new Color(c.belly), dark = new Color(c.dark), face = new Color(c.face), white = new Color(0xeee6d6), muzzle = new Color(0x8f7462);
  return (at, normal, into) => {
    const { x, y, z } = at, ax = Math.abs(x), wander = (fbm(x * 13 + 5, y * 13, z * 13, 2) - 0.5) * 0.06;
    into.copy(side).lerp(back, ramp(0, 0.8, normal.y)).lerp(belly, ramp(-0.15, -0.85, normal.y) * ramp(0.52, 0.42, y));
    let deep = 0, pale = 0;
    if (y > 0.67 && z > 0.31) {
      into.copy(face);
      // (a stripe from its horn past its eye to its lips, its nose's end)
      const down = (0.8 - y) * 0.85 + (z - 0.39) * 0.55, off = ax - (0.036 - down * 0.14);
      pale = ramp(0.0095, 0.0045, Math.abs(off - 0.002) + wander * 0.05) * ramp(0.37, 0.39, z);
      deep = ramp(0.498, 0.512, z) * 0.55 + ramp(0.012, 0.006, ax) * ramp(0.4, 0.43, z) * 0.3;
      into.lerp(white, pale * (c.saddle ? 0.95 : 0.7)).lerp(c.saddle ? muzzle : dark, deep * 0.7);
      const eye = Math.hypot((ax - EYE.x) * 0.6, y - EYE.y, z - EYE.z);
      if (eye < 0.0165) into.lerp(dark, ramp(0.0165, 0.0142, eye) * 0.9);
      pale = deep = 0;
    } else {
      deep = ramp(0.022, 0.012, ax + wander * 0.15) * ramp(0.55, 0.585, y) * (z < 0.24 ? 1 : 0);
      if (y < 0.24) deep = Math.max(deep, ramp(0.225, 0.19, y + wander) * (c.saddle ? 1 : 0.45) * (normal.z > -0.2 ? 1 : 0.6));
      if (c.saddle) pale = ramp(-0.215, -0.195, z + wander + (y - 0.5) * 0.18) * ramp(0.03, 0.01, z + wander + (y - 0.5) * 0.12) * ramp(0.33, 0.36, y);
      into.lerp(dark, deep * 0.88).lerp(white, pale);
    }
    into.multiplyScalar(0.8 + 0.38 * fbm(x * 90, y * 34, z * 90, 2));
  };
}

/** Its hair: short over its back, hung long down its flanks, at its throat and behind its thighs. */
const lies: Lies = (at, up, flow) => {
  const { y, z } = at;
  if (y < 0.24 || (y > 0.7 && z > 0.36)) return null;
  flow.y = -1;
  flow.z = -0.28;
  if (z < TAIL_ROOT[2] && y > 0.53) { flow.y = 0.1; flow.z = -1; return { long: 0.05, stands: 0.35, wide: 0.13 }; }
  if (y > 0.5 && z > 0.2) return { long: 0.05, stands: 0.16, wide: 0.12 };
  const skirt = y < 0.44 && z < 0.28 && z > -0.3;
  return { long: skirt ? 0.095 : up.y > 0.6 ? 0.03 : 0.052, stands: skirt ? 0.22 : 0.15, wide: skirt ? 0.095 : 0.14 };
};

/** Its horns, ears, eyes, beard, hooves, and its bell on its strap. */
function features(c: Coat, seed: number): Piece[] {
  const pieces: Piece[] = [], rng = mulberry(seed), dark = new Color(c.dark), horn = new Color(c.horn), tip = horn.clone().multiplyScalar(0.45);
  const add = (bone: string, geometry: Geometry): void => { pieces.push({ bone, geometry }); };
  for (const s of [1, -1]) {
    // (each horn ringed as it grew, darker to its tip)
    const spine = [[0.021, 0.822, 0.373], [0.029, 0.892, 0.362], [0.044, 0.955, 0.318], [0.066, 0.99, 0.25], [0.09, 0.988, 0.178], [0.108, 0.955, 0.122]].map(([x, y, z]) => v(s * x, y, z));
    const core = taperTube(spine, (t) => 0.0225 * (1 - t) ** 0.72 * (1 + 0.085 * Math.sin(t * 92) * (1 - t)) + 0.0022, 56, 10);
    const tones = new Color();
    add('head', tinted(core, (_x, y, z, into) => into.copy(horn).lerp(tip, ramp(0.26, 0.12, z)).multiplyScalar(0.8 + 0.3 * Math.sin((y - z) * 170)).lerp(tones.set(0x2b231c), ramp(0.84, 0.825, y) * 0.6)));
    const bone = s > 0 ? 'earL' : 'earR', ear = [[0.044, 0.8, 0.35], [0.085, 0.803, 0.343], [0.128, 0.788, 0.345], [0.163, 0.763, 0.352]].map(([x, y, z]) => v(s * x, y, z));
    const out = new Color(c.saddle ? c.dark : c.side);
    for (const g of leaf(ear, (t) => 0.0235 * Math.sqrt(1 - t ** 2.4) * (0.55 + 1.35 * Math.sin(Math.min(1, t * 1.5 + 0.25) * 1.57) ** 2 * 0.62) + 0.0015, v(0, -0.25, 1), 1.0,
      (_x, _y, _z, into) => into.copy(out), (x, _y, _z, into) => into.set(0xc9958a).lerp(out, ramp(0.1, 0.16, Math.abs(x)) * 0.7))) add(bone, g);
    pieces.push(...eyeOf(s, EYE, 0xd0a038, c.saddle ? c.face : c.side));
    add('head', tinted(shapes.sphere(1, 9, 7).scale(0.0042, 0.0062, 0.0036).rotateZ(s * 0.6).translate(s * 0.0125, 0.7235, 0.5315), 0x1c1412));
    add('head', tinted(taperTube([v(0, 0.708, 0.5325), v(s * 0.013, 0.7045, 0.524), v(s * 0.0215, 0.7085, 0.498), v(s * 0.0265, 0.7185, 0.468)], (t) => 0.0019 * (1 - t * 0.5), 8, 5), 0x3a2620));
    // (cloven: two toes side by side, their coronets, and the dew claws behind)
    for (const [bone, x, z] of [[s > 0 ? 'pawL' : 'pawR', s * 0.075, 0.187], [s > 0 ? 'footL' : 'footR', s * 0.077, -0.298]] as const) {
      for (const k of [-1, 1]) {
        const toe = shapes.cylinder(0.0118, 0.0148, 0.04, 12, 3).scale(1, 1, 1.75).translate(x + k * 0.0132, 0.02, z + 0.005), at = toe.attributes.position;
        for (let i = 0; i < at.count; i++) {
          const ahead = Math.max(0, at.getZ(i) - z) / 0.03, low = 1 - at.getY(i) / 0.04;
          at.setXYZ(i, at.getX(i) - k * ahead * 0.004 * low, at.getY(i), at.getZ(i) + ahead * low * 0.009);
        }
        toe.computeVertexNormals();
        add(bone, tinted(toe, (_x, y, _z, into) => into.set(0x2a211b).multiplyScalar(0.75 + 0.35 * Math.sin(y * 520) + y * 10)));
        add(bone, tinted(shapes.sphere(1, 7, 5).scale(0.0052, 0.009, 0.0065).translate(x + k * 0.0105, 0.058, z - 0.0265), 0x2a211b));
      }
    }
  }
  // (the beard: locks hung from its chin, longest in the middle)
  for (let k = 0; k < 30; k++) {
    const x = (rng() - 0.5) * 0.026, z = 0.452 + rng() * 0.036, long = (0.075 + rng() * 0.055) * (1 - Math.abs(x) * 18);
    const from = v(x, 0.692 + (0.488 - z) * 0.45, z), to = v(x * 1.5, from.y - long, z - 0.02 - rng() * 0.018), mid = from.clone().lerp(to, 0.5).add(v((rng() - 0.5) * 0.008, 0, 0.007));
    const tone = new Color(c.saddle ? c.dark : c.belly).multiplyScalar(0.85 + rng() * 0.4);
    add('jaw', tinted(taperTube([from, mid, to], (t) => 0.0042 * (1 - t) ** 0.7 + 0.0004, 5, 4), (_x, _y, _z, into) => into.copy(tone)));
  }
  // (a forelock between its horns)
  for (let k = 0; k < 12; k++) {
    const x = (rng() - 0.5) * 0.034, from = v(x, 0.836, 0.372 + rng() * 0.012), to = from.clone().add(v(x * 0.4, -0.018 - rng() * 0.012, 0.042));
    add('head', tinted(taperTube([from, from.clone().lerp(to, 0.5).add(v(0, 0.012, 0.004)), to], (t) => 0.0038 * (1 - t) + 0.0004, 4, 4), (_x, _y, _z, into) => into.copy(dark).lerp(horn, 0.25)));
  }
  const strap = shapes.torus(0.095, 0.0078, 6, 26).scale(1, 1.06, 1).rotateX(-1.07).translate(0, 0.582, 0.262);
  add('neck', tinted(strap, 0x5a3520));
  const bell = shapes.lathe([[0.001, 0.036], [0.0125, 0.034], [0.0165, 0.026], [0.019, 0.006], [0.0245, 0], [0.0215, 0.002], [0.001, 0.02]].map(([r, y]) => new Vec2(r, y)), 16).translate(0, 0.494, 0.36);
  add('neck', tinted(bell, (_x, y, _z, into) => into.set(0xc99a3e).multiplyScalar(y < 0.502 ? 0.75 : 1)));
  add('neck', tinted(shapes.sphere(0.0075, 8, 6).translate(0, 0.492, 0.36), 0x4a3a20));
  return pieces;
}

/** A goat of coat `k` made: as it's seen near by, and from across the green. */
export function* goatSkin(k: number): Generator<void, Skin, undefined> {
  const c = COATS[k % COATS.length], tones = coatOf(c), n = JOINTS.length, parts = bodyParts(), head = headParts(), bits = features(c, 91 + k);
  const box = new Box3(v(-0.19, 0.024, -0.56), v(0.19, 0.83, 0.43)), face = new Box3(v(-0.085, 0.6, 0.23), v(0.085, 0.86, 0.555));
  const body = yield* pelt(parts, box, 0.0115, tones, n, undefined, RIG);
  const skull = yield* pelt(head, face, 0.0066, tones, n, undefined, RIG);
  yield;
  const near = whole([{ geometry: body }, { geometry: skull }, { geometry: fur(body, 5600, 61 + k, lies) }, { geometry: fur(skull, 260, 62 + k, lies) }, ...bits], RIG);
  yield;
  const horns = bits.filter(({ bone }) => bone === 'earL' || bone === 'earR').concat(bits.filter(({ bone, geometry }) => bone === 'head' && geometry.attributes.position.count > 2000));
  const far = whole([{ geometry: yield* pelt([...parts, ...head], new Box3(box.min, v(0.19, 0.87, 0.56)), 0.03, tones, n, undefined, RIG) }, ...horns], RIG);
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.48, -0.02), 0.85);
  return { near, far };
}

const even = (n: number): number[] => Array.from({ length: TAIL }, () => n);
const STAND: Hold = {
  y: 0.524, z: -0.25, pelvis: 0.02, loin: -0.01, ribs: 0, neck: 0, head: 0, front: 0.185, wrist: 0, hind: -0.32, hock: 0, spread: 0, lids: 0.12,
  yaw: even(0), rise: [0.35, 0.7, 0.95, 1.1],
};
export const GOAT: Kind = {
  rig: RIG, size: 1.12, head: 1, unit: 2.2, stride: 0.62, pace: 1.02, planted: 0.63, lift: 0.055, supple: 1.15, lids: 1.5, flop: 0.3,
  gait: { nods: 0.1, surge: 0.008, barrel: 0.009, folds: 0.6, flicks: 0.9 },
  holds: {
    stand: STAND, sit: STAND,
    walk: { ...STAND, y: 0.514, neck: 0.26, head: 0.05, rise: [0.6, 1.0, 1.2, 1.3] },
    // (its legs folded under it, its neck up)
    lie: { y: 0.2, z: -0.25, pelvis: -0.06, loin: -0.05, ribs: 0, neck: 0.06, head: 0.04, front: 0.24, wrist: -1.42, hind: -0.05, hock: 1.36, spread: 0.02, lids: 0.45, yaw: [0.2, 0.3, 0.3, 0.3], rise: [-0.7, -0.6, -0.3, 0] },
    stretch: { ...STAND, y: 0.54, pelvis: 0.2, loin: 0.24, ribs: 0.12, neck: -0.25, head: -0.3, front: 0.3, wrist: 0.2, hind: -0.42, lids: 0.7 },
    // (down to the grass, its shoulders after it, one foreleg's bend taken)
    feed: { ...STAND, y: 0.522, z: -0.265, pelvis: 0.12, loin: 0.24, ribs: 0.34, neck: 2.32, head: 1.02, front: 0.235, wrist: 0.12, hind: -0.33, lids: 0.3, rise: [0.1, 0.35, 0.5, 0.6] },
  },
  waves: { tip: 0.5, root: 0, lags: 0.9, laid: 0.4 },
  // (it crops as it grazes, and chews the cud as it lies and between bites)
  jaw: (now, t, { lie, feed }) => {
    const chews = Math.max(lie * 0.8, feed, now.walk < 0.1 && Math.sin(t * 0.37) > 0.1 ? 0.6 : 0);
    return chews * 0.085 * (1 + Math.sin(t * 8.4));
  },
};
