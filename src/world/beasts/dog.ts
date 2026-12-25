// The watch's sheepdog: black over tan with a white blaze, ruff, feet and tail's tip, its coat long at its neck, its
// breeches and its tail. It walks, sits up, lies with its paws out before it, sniffs about, bows to stretch, and pants
// with its tongue out. From Kenneth, of one made of stiff pieces: "animals need better animations, and better models".
import { Box3, Color, Sphere, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import type { Part } from '../../entities/models/sdf';
import { fbm } from '../decorCarve';
import { tinted } from '../houseKit';
import { eyeOf, fur, leaf, partsOn, pelt, ramp, rigOf, v, whole, type Joint, type Lies, type P3, type Piece, type Tones } from './pelt';
import type { Hold, Kind, Skin } from './quadruped';

/** its joints as it stands */
const TAIL = 9, TAIL_SEG = 0.044, TAIL_ROOT: P3 = [0, 0.482, -0.315];
const JOINTS: Joint[] = [
  ['pelvis', null, [0, 0.44, -0.225]], ['loin', 'pelvis', [0, 0.465, -0.075]], ['ribs', 'loin', [0, 0.455, 0.075]],
  ['neck', 'ribs', [0, 0.485, 0.205]], ['nape', 'neck', [0, 0.555, 0.25]], ['head', 'nape', [0, 0.628, 0.3]], ['lids', 'head', [0, 0.664, 0.3655]],
  ['jaw', 'head', [0, 0.622, 0.335]], ['tongue', 'jaw', [0, 0.6205, 0.372]], ['earL', 'head', [0.046, 0.692, 0.302]], ['earR', 'head', [-0.046, 0.692, 0.302]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`shoulder${n}`, 'ribs', [s * 0.058, 0.425, 0.17]], [`elbow${n}`, `shoulder${n}`, [s * 0.064, 0.285, 0.12]],
    [`wrist${n}`, `elbow${n}`, [s * 0.061, 0.112, 0.143]], [`paw${n}`, `wrist${n}`, [s * 0.061, 0.022, 0.166]],
    [`hip${n}`, 'pelvis', [s * 0.052, 0.43, -0.215]], [`stifle${n}`, `hip${n}`, [s * 0.07, 0.268, -0.158]],
    [`hock${n}`, `stifle${n}`, [s * 0.064, 0.142, -0.284]], [`foot${n}`, `hock${n}`, [s * 0.064, 0.022, -0.262]],
  ]),
  ...Array.from({ length: TAIL }, (_, k): Joint => [`tail${k}`, k ? `tail${k - 1}` : 'pelvis', [0, TAIL_ROOT[1], TAIL_ROOT[2] - k * TAIL_SEG]]),
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);
const EYE = { x: 0.0305, y: 0.664, z: 0.3655, r: 0.0118, out: 0.42, pupil: [0.52, 0.52], open: 0.5 } as const;

function bodyParts(): Part[] {
  const parts: Part[] = [
    egg('ribs', [0, 0.405, 0.1], [0.085, 0.125, 0.15], 0.05), egg('loin', [0, 0.432, -0.06], [0.076, 0.088, 0.14], 0.05),
    egg('pelvis', [0, 0.442, -0.21], [0.073, 0.086, 0.11], 0.05), egg('ribs', [0, 0.39, 0.205], [0.064, 0.09, 0.062], 0.04),
    limb('neck', [0, 0.462, 0.185], [0, 0.555, 0.25], 0.084, 0.072, 0.04), limb('nape', [0, 0.548, 0.245], [0, 0.632, 0.3], 0.072, 0.054, 0.03),
    // (its ruff, fuller than its neck)
    egg('neck', [0, 0.47, 0.235], [0.08, 0.092, 0.06], 0.05),
  ];
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const at = (name: string): P3 => AT.get(name + n)!;
    parts.push(
      egg(`shoulder${n}`, [s * 0.062, 0.375, 0.165], [0.036, 0.09, 0.06], 0.035), limb(`shoulder${n}`, [s * 0.063, 0.36, 0.15], at('elbow'), 0.042, 0.029, 0.025),
      limb(`elbow${n}`, at('elbow'), at('wrist'), 0.0305, 0.0215, 0.014), limb(`wrist${n}`, at('wrist'), [s * 0.061, 0.04, 0.156], 0.0222, 0.0215, 0.012),
      egg(`paw${n}`, [s * 0.061, 0.0225, 0.176], [0.0275, 0.0225, 0.034], 0.013),
      egg(`hip${n}`, [s * 0.06, 0.375, -0.2], [0.041, 0.095, 0.078], 0.04), limb(`hip${n}`, [s * 0.062, 0.37, -0.19], at('stifle'), 0.066, 0.044, 0.03),
      limb(`stifle${n}`, at('stifle'), at('hock'), 0.043, 0.0225, 0.022), limb(`hock${n}`, at('hock'), [s * 0.064, 0.04, -0.265], 0.0215, 0.0215, 0.01),
      egg(`foot${n}`, [s * 0.064, 0.0205, -0.245], [0.025, 0.0205, 0.032], 0.012),
    );
    for (const [paw, z] of [[`paw${n}`, 0.199], [`foot${n}`, -0.222]] as const) for (const t of [-1.5, -0.5, 0.5, 1.5]) {
      parts.push(egg(paw, [s * (paw.startsWith('paw') ? 0.061 : 0.064) + t * 0.0118, 0.0148, z - Math.abs(t) * 0.0055], [0.0078, 0.0142, 0.0155], 0.0035));
    }
  }
  // (a brush: thickest past its middle, then to a point)
  const brush = [0.022, 0.026, 0.032, 0.037, 0.04, 0.041, 0.038, 0.03, 0.018, 0.006];
  for (let k = 0; k < TAIL; k++) {
    const [x, y, z] = AT.get(`tail${k}`)!;
    parts.push(limb(`tail${k}`, [x, y, z + (k ? 0 : 0.025)], [x, y, z - TAIL_SEG], brush[k], brush[k + 1], 0.01));
  }
  return parts;
}

/** Its head, meshed finer than its body: a broad skull with a stop, its muzzle square and its lips' line under it. */
function headParts(): Part[] {
  const parts: Part[] = [
    limb('nape', [0, 0.56, 0.253], [0, 0.632, 0.3], 0.066, 0.0535, 0.03),
    egg('head', [0, 0.661, 0.318], [0.058, 0.049, 0.064], 0.018), egg('head', [0, 0.631, 0.33], [0.045, 0.035, 0.05], 0.02),
    limb('head', [0, 0.645, 0.372], [0, 0.634, 0.452], 0.0315, 0.0205, 0.014), egg('head', [0, 0.6335, 0.447], [0.0205, 0.0165, 0.02], 0.008),
  ];
  for (const s of [1, -1]) {
    parts.push(
      egg('head', [s * 0.031, 0.633, 0.337], [0.028, 0.032, 0.036], 0.018), egg('head', [s * 0.0235, 0.683, 0.352], [0.018, 0.0115, 0.0155], 0.01),
      egg('head', [s * 0.0105, 0.6225, 0.435], [0.0115, 0.0135, 0.026], 0.007),
    );
  }
  return parts;
}
const jawParts = (): Part[] => [
  limb('jaw', [0, 0.612, 0.338], [0, 0.6095, 0.4], 0.023, 0.0165, 0.01), limb('jaw', [0, 0.6095, 0.4], [0, 0.6135, 0.434], 0.0165, 0.0105, 0.008),
];

const MERLE = new Color(0x85838a);
const BLACK = new Color(0x241f1d), SHEEN = new Color(0x3d3330), TAN = new Color(0xa3683a), WHITE = new Color(0xf0e8da);
/** Its coat by where on it a point is. */
const coat: Tones = (at, normal, into) => {
  const { x, y, z } = at, ax = Math.abs(x), wander = (fbm(x * 17 + 3, y * 17, z * 17, 2) - 0.5) * 0.05;
  into.copy(BLACK).lerp(SHEEN, ramp(0.2, 0.95, normal.y) * 0.8);
  let tan = 0, white = 0;
  if (z < TAIL_ROOT[2] - 0.02 && y > 0.4) white = ramp(TAIL_ROOT[2] - TAIL_SEG * 5.6, TAIL_ROOT[2] - TAIL_SEG * 6.8, z + wander);
  else if (y > 0.57 && z > 0.255) {
    // (its face: a blaze from its brow down its muzzle, a tan spot over each eye and tan cheeks)
    white = Math.max(ramp(0.017, 0.011, ax + wander * 0.12) * ramp(0.3, 0.33, z), ramp(0.386, 0.405, z + (y - 0.63) * 0.35), ramp(0.606, 0.592, y + wander * 0.2));
    const brow = Math.hypot(ax - 0.0275, (y - 0.688) * 1.3, (z - 0.362) * 0.6);
    tan = Math.max(ramp(0.0105, 0.0065, brow), ramp(0.646, 0.632, y + wander * 0.15) * ramp(0.33, 0.352, z) * ramp(0.02, 0.03, ax));
    const eye = Math.hypot(ax - EYE.x - 0.002, (y - EYE.y) * 1.15, (z - EYE.z) * 0.5);
    if (eye < 0.0142) { into.set(0x120d0b); return; }
  } else {
    const collar = Math.abs((y - 0.53) * 0.72 + (z - 0.24) * 0.5);
    white = Math.max(ramp(0.19, 0.225, z + wander) * ramp(0.61, 0.575, y), ramp(0.05, 0.03, collar + wander * 0.4) * ramp(0.12, 0.2, z), ramp(-0.4, -0.85, normal.y) * ramp(0.4, 0.3, y) * ramp(0.05, 0.03, ax));
    if (y < 0.3 && z > 0.05) { white = Math.max(white, ramp(0.235, 0.2, y + wander)); tan = ramp(0.33, 0.29, y + wander); }
    if (y < 0.33 && z < 0) { white = Math.max(white, ramp(0.13, 0.1, y + wander)); tan = ramp(0.24, 0.19, y + wander) * 0.9; }
  }
  // A broken blue-grey saddle with little islands of dark guard hairs.
  const patches = fbm(x * 12 + 7, y * 11, z * 9, 3);
  if (z < 0.23 && y > 0.26) into.lerp(MERLE, ramp(0.48, 0.62, patches) * ramp(0.26, 0.4, y));
  into.lerp(TAN, tan).lerp(WHITE, white);
  into.multiplyScalar(0.78 + 0.42 * fbm(x * 130, y * 60, z * 34, 2));
};

/** Its hair: long and lying back off its neck, hanging under its chest, behind its legs and from its tail. */
const lies: Lies = (at, up, flow) => {
  const { x, y, z } = at;
  if (y < 0.045 || (y > 0.59 && z > 0.335)) return null;
  if (z < TAIL_ROOT[2] && y > 0.4) {
    flow.y = up.y < 0.2 ? -0.75 : -0.1;
    flow.z = -1;
    return { long: up.y < 0 ? 0.062 : 0.036, stands: 0.2, wide: 0.13 };
  }
  if (y > 0.57 && z > 0.25) { flow.y = -0.7; flow.z = -1; return { long: Math.abs(x) > 0.03 ? 0.034 : 0.016, stands: 0.18, wide: 0.14 }; }
  if (z > 0.12 && y > 0.36) { flow.y = -1; flow.z = -0.45; return { long: 0.055, stands: 0.2, wide: 0.13 }; }
  flow.y = y < 0.36 ? -1 : -0.4;
  flow.z = y < 0.36 ? -0.45 : -1;
  // (the feathering behind its forelegs, its breeches, the fringe of its belly)
  const behind = up.z < -0.45 && y > 0.16, under = up.y < -0.6 && y > 0.28;
  return { long: behind || under ? 0.052 : y < 0.12 ? 0.011 : y < 0.3 ? 0.016 : 0.034, stands: behind || under ? 0.5 : 0.17, wide: behind || under ? 0.12 : 0.15 };
};

/** Its ears, half up, their tips folded over; its eyes, its nose, its tongue and the dark of its mouth; its collar. */
function features(): Piece[] {
  const pieces: Piece[] = [];
  for (const s of [1, -1]) {
    const bone = s > 0 ? 'earL' : 'earR';
    const spine = [[0.041, 0.686, 0.303], [0.057, 0.722, 0.301], [0.069, 0.744, 0.314], [0.074, 0.731, 0.336], [0.075, 0.71, 0.345]].map(([x, y, z]) => v(s * x, y, z));
    const wide = (t: number): number => 0.0245 * Math.sqrt(1 - t ** 2.2) * (0.92 + 0.3 * t * (1 - t)) + 0.0012;
    for (const geometry of leaf(spine, wide, v(s * 0.35, 0, 1), 0.85, 0x211c1a, (_x, y, _z, into) => into.set(0x8a6a5c).lerp(BLACK, ramp(0.705, 0.735, y)))) pieces.push({ bone, geometry });
    pieces.push(...eyeOf(s, EYE, 0x74431c, 0x2a2220));
  }
  const nose = shapes.sphere(1, 14, 10).scale(0.0142, 0.0108, 0.0105).translate(0, 0.6455, 0.4655);
  pieces.push({ bone: 'head', geometry: tinted(nose, (x, y, _z, into) => into.set(Math.hypot((Math.abs(x) - 0.0068) * 1.2, y - 0.6435) < 0.0033 ? 0x050404 : 0x191413)) });
  const lip = (points: Vec3[], r: number): void => { pieces.push({ bone: 'head', geometry: tinted(taperTube(points, (t) => r * (1 - t * 0.5), 8, 5), 0x15100f) }); };
  lip([v(0, 0.637, 0.4685), v(0, 0.63, 0.4675), v(0, 0.622, 0.463)], 0.0016);
  for (const s of [1, -1]) lip([v(0, 0.6205, 0.4635), v(s * 0.0125, 0.6125, 0.452), v(s * 0.0195, 0.6085, 0.42), v(s * 0.0235, 0.6135, 0.385)], 0.0028);
  // (its mouth's dark between its lips, and its tongue, which only its jaw let down shows)
  pieces.push({ bone: 'head', geometry: tinted(shapes.sphere(1, 12, 8).scale(0.0175, 0.0075, 0.045).translate(0, 0.6165, 0.4), 0x2a0f10) });
  const tongue = leaf([v(0, 0.6205, 0.372), v(0, 0.6225, 0.41), v(0, 0.6225, 0.437), v(0, 0.6165, 0.455), v(0, 0.603, 0.4605)], (t) => 0.0128 * Math.sqrt(1 - t ** 5) + 0.001, v(0, 1, 0), 0.5, 0xb9535c, 0xd8737a);
  for (const geometry of tongue) pieces.push({ bone: 'tongue', geometry });
  const collar = shapes.torus(0.0885, 0.0092, 7, 28).rotateX(-0.963).translate(0, 0.543, 0.243);
  pieces.push({ bone: 'neck', geometry: tinted(collar, 0x9c2a24) }, { bone: 'neck', geometry: tinted(shapes.cylinder(0.0135, 0.0135, 0.003, 14).rotateX(1.2).translate(0, 0.474, 0.329), 0xd9a441) });
  return pieces;
}

/** The dog made: as it's seen near by, and from across the green. */
export function* dogSkin(): Generator<void, Skin, undefined> {
  const n = JOINTS.length, parts = bodyParts(), head = headParts(), box = new Box3(v(-0.14, -0.012, -0.78), v(0.14, 0.72, 0.31));
  const face = new Box3(v(-0.085, 0.49, 0.2), v(0.085, 0.735, 0.49)), bits = features();
  const body = yield* pelt(parts, box, 0.0098, coat, n, undefined, RIG);
  const skull = yield* pelt([...head, egg('neck', [0, 0.5, 0.22], [0.05, 0.05, 0.03], 0.01)], face, 0.0062, coat, n, undefined, RIG);
  const jaw = yield* pelt(jawParts(), face, 0.0058, coat, n, undefined, RIG);
  yield;
  const near = whole([{ geometry: body }, { geometry: skull }, { geometry: jaw }, { geometry: fur(body, 5200, 41, lies) }, { geometry: fur(skull, 700, 42, lies) }, ...bits], RIG);
  yield;
  const far = whole([{ geometry: yield* pelt([...parts, ...head, ...jawParts()], new Box3(box.min, v(0.14, 0.74, 0.5)), 0.026, coat, n, undefined, RIG) }, ...bits.filter(({ bone }) => bone?.startsWith('ear'))], RIG);
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.36, -0.08), 0.85);
  return { near, far };
}

const even = (n: number): number[] => Array.from({ length: TAIL }, () => n);
const STAND: Hold = {
  y: 0.434, z: -0.225, pelvis: 0.03, loin: -0.02, ribs: 0, neck: 0.12, head: 0.04, front: 0.166, wrist: 0, hind: -0.262, hock: 0, spread: 0, lids: 0.05,
  yaw: even(0), rise: [-0.95, -1.05, -1.0, -0.8, -0.5, -0.2, 0.1, 0.35, 0.5],
};
const SITS: Hold = {
  y: 0.142, z: -0.175, pelvis: -0.72, loin: -0.84, ribs: -0.82, neck: -0.3, head: 0.03, front: 0.152, wrist: 0, hind: 0.045, hock: 1.22, spread: 0.026, lids: 0.08,
  yaw: [0.15, 0.3, 0.45, 0.5, 0.5, 0.45, 0.4, 0.3, 0.2], rise: [-0.7, -0.25, 0, 0, 0, 0.05, 0.1, 0.15, 0.2],
};
export const DOG: Kind = {
  rig: RIG, size: 1.04, head: 1.06, unit: 1.9, stride: 0.72, pace: 1.35, planted: 0.62, lift: 0.05, supple: 1, lids: 1.5,
  leads: [-0.012, 0.05], trot: { from: 1.1, stride: 0.8, pace: 2.3, planted: 0.46, sinks: 0.008 }, flop: 0.2,
  holds: {
    stand: STAND, sit: SITS,
    walk: { ...STAND, y: 0.424, neck: 0.32, rise: [-0.35, -0.3, -0.05, 0.2, 0.45, 0.65, 0.75, 0.75, 0.65] },
    // (down on its elbows, its paws out before it, its hocks flat beside it)
    lie: { y: 0.122, z: -0.22, pelvis: -0.12, loin: -0.1, ribs: -0.06, neck: 0.02, head: 0.06, front: 0.36, wrist: 1.42, hind: -0.06, hock: 1.24, spread: 0.03, lids: 0.3,
      yaw: [0.3, 0.55, 0.75, 0.85, 0.9, 0.9, 0.9, 0.9, 0.9], rise: [-0.85, -0.3, 0, 0, 0, 0, 0, 0.05, 0.1] },
    // (its bow: elbows down, its rump up)
    stretch: { ...STAND, y: 0.44, z: -0.26, pelvis: 0.44, loin: 0.6, ribs: 0.36, neck: -0.25, head: -0.15, front: 0.4, wrist: 0.75, hind: -0.3, lids: 0.75, rise: [0.6, 0.9, 1.1, 1.1, 0.95, 0.7, 0.4, 0.1, -0.1] },
    // (its nose to the ground)
    feed: { ...STAND, y: 0.436, z: -0.24, pelvis: 0.16, loin: 0.3, ribs: 0.42, neck: 1.85, head: 1.12, front: 0.2, lids: 0.2, rise: [-0.5, -0.4, -0.1, 0.2, 0.4, 0.55, 0.6, 0.6, 0.5] },
  },
  waves: { tip: 0.32, root: 0.42, lags: 1.1, laid: 0.8 },
  // (it pants as it's glad, sat or lying, or trotting; its mouth's shut as it noses about)
  jaw: (now, t, { sit, lie, feed, trot }) => {
    const pants = Math.max(sit, lie * 0.8, trot * 0.7, ramp(5, 10, now.wag)) * (1 - feed) * (1 - (now.stretch ?? 0));
    return pants * (0.3 + 0.055 * Math.sin(t * 16)) + (now.stretch ?? 0) * 0.42;
  },
};
