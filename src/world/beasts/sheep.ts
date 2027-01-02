// The sheep: a deep fleece of round locks on thin bare legs, a narrow bare face under a woolly poll with its ears out to
// the sides, a long woolly tail. One of them has a pale face and horns curled round its ears, one's black. They crop
// fast and close, their noses going from side to side, chew with their jaw thrown sideways, and go down on their knees
// first as they lie down. From Kenneth, of ones made of stretched balls: "I'd sculpt proper bodies, faces and wool".
import { Box3, Color, Sphere, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import { distanceOf, type Part } from '../../entities/models/sdf';
import { fbm } from '../decorCarve';
import { tinted } from '../houseKit';
import { bump, drifts, halfway, since, soft, type Lively } from './lively';
import { eyeAfar, eyeOf, fur, hoofsAfar, leaf, lipped, partsOn, pelt, ramp, rigOf, v, whole, type Joint, type Lies, type P3, type Piece, type Tones } from './pelt';
import type { Hold, Kind, Skin } from './quadruped';
import type { Pose } from '../animals';
import { fleeceOn, locks } from './wool';

const TAIL = 4, TAIL_SEG = 0.062, TAIL_ROOT: P3 = [0, 0.575, -0.375];
const JOINTS: Joint[] = [
  ['pelvis', null, [0, 0.5, -0.25]], ['loin', 'pelvis', [0, 0.515, -0.08]], ['ribs', 'loin', [0, 0.5, 0.085]],
  ['neck', 'ribs', [0, 0.525, 0.235]], ['nape', 'neck', [0, 0.62, 0.315]], ['head', 'nape', [0, 0.72, 0.385]], ['lids', 'head', [0, 0.737, 0.43]],
  ['jaw', 'head', [0, 0.694, 0.413]], ['earL', 'head', [0.046, 0.752, 0.384]], ['earR', 'head', [-0.046, 0.752, 0.384]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`shoulder${n}`, 'ribs', [s * 0.076, 0.47, 0.195]], [`elbow${n}`, `shoulder${n}`, [s * 0.08, 0.325, 0.152]],
    [`wrist${n}`, `elbow${n}`, [s * 0.075, 0.18, 0.172]], [`paw${n}`, `wrist${n}`, [s * 0.074, 0.032, 0.178]],
    [`hip${n}`, 'pelvis', [s * 0.07, 0.475, -0.25]], [`stifle${n}`, `hip${n}`, [s * 0.088, 0.335, -0.18]],
    [`hock${n}`, `stifle${n}`, [s * 0.078, 0.212, -0.325]], [`foot${n}`, `hock${n}`, [s * 0.077, 0.032, -0.3]],
  ]),
  ...Array.from({ length: TAIL }, (_, k): Joint => [`tail${k}`, k ? `tail${k - 1}` : 'pelvis', [0, TAIL_ROOT[1], TAIL_ROOT[2] - k * TAIL_SEG]]),
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);
// (its pupil a slot laid level, as a goat's)
const EYE = { x: 0.0385, y: 0.737, z: 0.43, r: 0.0125, out: 1.15, pupil: [0.68, 0.26], open: 0.75 } as const;

interface Coat { wool: number; deep: number; soil: number; skin: number; muzzle: number; iris: number; hoof: number; poll: boolean; horns: boolean }
const COATS: readonly Coat[] = [
  { wool: 0xcfc2a5, deep: 0x6d5b40, soil: 0x776243, skin: 0x2b2521, muzzle: 0x171312, iris: 0x8f6a2c, hoof: 0x1d1815, poll: true, horns: false },
  { wool: 0xc4b592, deep: 0x66543a, soil: 0x705c3f, skin: 0xb5a68a, muzzle: 0x8d6b5c, iris: 0xa5803a, hoof: 0x4a3d30, poll: false, horns: true },
  { wool: 0x4b3b30, deep: 0x1d1613, soil: 0x5f4a38, skin: 0x1c1715, muzzle: 0x0f0c0b, iris: 0xa97a30, hoof: 0x15110f, poll: true, horns: false },
];

/** Its fleece: a barrel as broad as it's deep, its breast and its rump round with it, down to its knees and its hocks. */
function woolParts(c: Coat, stands = 1): Part[] {
  const { lump, roll } = fleeceOn(RIG, stands);
  const parts: Part[] = [
    lump('ribs', [0, 0.475, 0.115], [0.152, 0.176, 0.19], 0.07), lump('loin', [0, 0.462, -0.075], [0.175, 0.176, 0.215], 0.08),
    lump('pelvis', [0, 0.485, -0.25], [0.145, 0.155, 0.14], 0.08), lump('ribs', [0, 0.465, 0.265], [0.098, 0.125, 0.07], 0.06),
    lump('ribs', [0, 0.632, 0.11], [0.06, 0.03, 0.1], 0.06, 0.8), lump('pelvis', [0, 0.617, -0.2], [0.07, 0.03, 0.09], 0.06, 0.8), lump('loin', [0, 0.617, -0.04], [0.068, 0.03, 0.14], 0.07, 0.8),
    roll('neck', [0, 0.515, 0.215], [0, 0.625, 0.318], 0.122, 0.09, 0.06), roll('nape', [0, 0.615, 0.308], [0, 0.708, 0.36], 0.089, 0.066, 0.04, 0.8),
  ];
  if (c.poll) parts.push(lump('head', [0, 0.772, 0.397], [0.041, 0.027, 0.042], 0.016, 0.75), lump('head', [0, 0.76, 0.43], [0.022, 0.016, 0.022], 0.014, 0.55));
  for (const [n, s] of [['L', 1], ['R', -1]] as const) parts.push(
    lump(`shoulder${n}`, [s * 0.098, 0.43, 0.185], [0.05, 0.105, 0.078], 0.06), roll(`shoulder${n}`, [s * 0.087, 0.38, 0.17], [s * 0.081, 0.318, 0.155], 0.05, 0.036, 0.035, 0.8),
    lump(`hip${n}`, [s * 0.09, 0.435, -0.235], [0.064, 0.118, 0.1], 0.06), roll(`hip${n}`, [s * 0.088, 0.39, -0.195], [s * 0.088, 0.325, -0.19], 0.072, 0.054, 0.04, 0.85),
    roll(`stifle${n}`, [s * 0.087, 0.328, -0.193], [s * 0.081, 0.255, -0.277], 0.053, 0.03, 0.03, 0.7),
  );
  const stub = [0.033, 0.038, 0.037, 0.033, 0.017];
  for (let k = 0; k < TAIL; k++) {
    const [x, y, z] = AT.get(`tail${k}`)!;
    parts.push(roll(`tail${k}`, [x, y, z + (k ? 0 : 0.03)], [x, y, z - TAIL_SEG], stub[k], stub[k + 1], 0.012, 0.6));
  }
  return parts;
}

/** What's bare of it: its legs, fine and hard, and its head, long and narrow, its nose a little arched. */
function bareParts(): { legs: Part[]; head: Part[] } {
  const legs: Part[] = [], head: Part[] = [
    egg('head', [0, 0.737, 0.397], [0.0425, 0.0425, 0.052], 0.02), limb('head', [0, 0.727, 0.425], [0, 0.664, 0.518], 0.0355, 0.0235, 0.02),
    limb('head', [0, 0.7385, 0.434], [0, 0.6765, 0.523], 0.0285, 0.0185, 0.024), egg('head', [0, 0.6585, 0.526], [0.0255, 0.0215, 0.0205], 0.01),
    limb('jaw', [0, 0.694, 0.412], [0, 0.646, 0.49], 0.033, 0.0175, 0.018), egg('jaw', [0, 0.6405, 0.504], [0.0185, 0.0125, 0.0185], 0.008),
    limb('nape', [0, 0.635, 0.325], [0, 0.72, 0.378], 0.06, 0.043, 0.02),
  ];
  for (const s of [1, -1]) head.push(
    egg('head', [s * 0.031, 0.7465, 0.424], [0.0165, 0.0095, 0.019], 0.012), egg('head', [s * 0.0235, 0.706, 0.432], [0.016, 0.027, 0.034], 0.016),
    egg('head', [s * 0.0125, 0.6575, 0.5335], [0.0105, 0.01, 0.0115], 0.006),
  );
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const at = (name: string): P3 => AT.get(name + n)!;
    legs.push(
      limb(`shoulder${n}`, at('shoulder'), at('elbow'), 0.045, 0.031, 0.02), limb(`elbow${n}`, at('elbow'), at('wrist'), 0.0315, 0.02, 0.014),
      egg(`wrist${n}`, [s * 0.075, 0.181, 0.175], [0.0225, 0.0275, 0.0235], 0.012), limb(`wrist${n}`, at('wrist'), [s * 0.074, 0.073, 0.172], 0.0175, 0.0145, 0.01),
      egg(`wrist${n}`, [s * 0.074, 0.063, 0.174], [0.0185, 0.019, 0.02], 0.01), limb(`paw${n}`, [s * 0.074, 0.06, 0.174], [s * 0.074, 0.04, 0.182], 0.0165, 0.019, 0.008),
      limb(`hip${n}`, at('hip'), at('stifle'), 0.05, 0.04, 0.02), limb(`stifle${n}`, at('stifle'), at('hock'), 0.037, 0.0195, 0.02),
      egg(`hock${n}`, [s * 0.078, 0.214, -0.3265], [0.0185, 0.026, 0.024], 0.012), limb(`hock${n}`, at('hock'), [s * 0.077, 0.073, -0.306], 0.0185, 0.0145, 0.01),
      egg(`hock${n}`, [s * 0.077, 0.063, -0.305], [0.0185, 0.019, 0.02], 0.01), limb(`foot${n}`, [s * 0.077, 0.06, -0.304], [s * 0.077, 0.04, -0.297], 0.0165, 0.019, 0.008),
    );
  }
  return { legs, head };
}

const least = (parts: readonly Part[], x: number, y: number, z: number): number => parts.reduce((d, part) => Math.min(d, distanceOf(part, x, y, z)), 1);

/** Its colours (`afar`: as they run together from across a meadow, where a parting caught by one corner of a big
 *  triangle was a dark patch on it), and whether a place on it is wool (over 0) or bare. */
function coatOf(c: Coat, wool: readonly Part[], bare: readonly Part[], afar = false): { tones: Tones; woolly: (x: number, y: number, z: number) => number } {
  const light = new Color(c.wool), deep = new Color(c.deep), soil = new Color(c.soil), skin = new Color(c.skin), muzzle = new Color(c.muzzle), pink = new Color(0x9c6a5c), t = new Color();
  const woolly = (x: number, y: number, z: number): number => least(bare, x, y, z) - least(wool, x, y, z);
  return {
    woolly,
    tones: ({ x, y, z }, normal, into) => {
      const hair = ramp(-0.001, 0.005, woolly(x, y, z)), wander = fbm(x * 11 + 3, y * 11, z * 11, 2) - 0.5;
      into.copy(skin).multiplyScalar(0.84 + 0.32 * fbm(x * 70, y * 30, z * 70, 2));
      if (y > 0.6 && z > 0.36) {
        into.lerp(muzzle, ramp(0.512, 0.532, z - (y - 0.655) * 0.3) * 0.85);
        const eye = Math.hypot((Math.abs(x) - EYE.x) * 0.6, y - EYE.y, z - EYE.z);
        into.lerp(t.copy(c.horns ? pink : muzzle), ramp(0.0195, 0.0145, eye) * 0.7);
      } else if (c.horns) into.lerp(t.set(0xa98f6c), ramp(0.24, 0.1, y + wander * 0.05) * 0.6);
      else into.multiplyScalar(1 + ramp(0.1, 0.2, y) * 0.25);
      if (hair > 0) {
        const high = afar ? 0.37 + 0.2 * locks(x, y, z) : locks(x, y, z);
        t.copy(deep).lerp(light, ramp(0.06, 0.62, high)).multiplyScalar(0.86 + 0.2 * high + 0.34 * wander);
        // (the meadow in it: under its belly, behind its thighs and at its knees)
        t.lerp(soil, Math.min(0.62, 0.5 * ramp(0.42, 0.3, y + wander * 0.1) + 0.45 * ramp(-0.31, -0.4, z) * ramp(0.58, 0.44, y) + 0.3 * ramp(0.1, 0.34, wander)) * (1 - 0.35 * high));
        t.multiplyScalar(0.86 + 0.16 * ramp(-0.6, 0.7, normal.y));
        into.lerp(t, hair);
      }
      into.r = Math.min(1, into.r); into.g = Math.min(1, into.g); into.b = Math.min(1, into.b);
    },
  };
}

/** Its ears, eyes, nostrils, lips, hooves, and the horns of one that has them. */
function features(c: Coat): Piece[] {
  const pieces: Piece[] = [], horn = new Color(0x9a8a6c), hoof = new Color(c.hoof), skin = new Color(c.skin);
  const add = (bone: string, geometry: Geometry): void => { pieces.push({ bone, geometry }); };
  for (const s of [1, -1]) {
    const ear = [[0.04, 0.752, 0.38], [0.074, 0.75, 0.374], [0.108, 0.733, 0.372], [0.134, 0.711, 0.376]].map(([x, y, z]) => v(s * x, y, z));
    for (const g of leaf(ear, (t) => 0.0195 * Math.sqrt(1 - t ** 2.6) * (0.62 + 0.6 * Math.sin(Math.min(1, t * 1.5 + 0.2) * 1.57) ** 2) + 0.0012, v(0, -0.35, 1), 0.95,
      (_x, _y, _z, into) => into.copy(skin), (x, _y, _z, into) => into.set(c.horns ? 0xcf9a8b : 0x6d4a42).lerp(skin, ramp(0.085, 0.13, Math.abs(x)) * 0.8))) add(s > 0 ? 'earL' : 'earR', g);
    pieces.push(...eyeOf(s, EYE, c.iris, c.skin));
    add('head', tinted(shapes.sphere(1, 9, 7).scale(0.0036, 0.0062, 0.0034).rotateZ(s * 0.75).translate(s * 0.0105, 0.6625, 0.5448), 0x0c0808));
    add('head', tinted(taperTube([v(0, 0.6475, 0.543), v(s * 0.0125, 0.6445, 0.536), v(s * 0.0205, 0.649, 0.513), v(s * 0.0245, 0.6585, 0.486)], (t) => 0.0018 * (1 - t * 0.5), 8, 5), c.horns ? 0x54382f : 0x080606));
    for (const [bone, x, z] of [[s > 0 ? 'pawL' : 'pawR', s * 0.074, 0.182], [s > 0 ? 'footL' : 'footR', s * 0.077, -0.296]] as const) for (const k of [-1, 1]) {
      const toe = shapes.cylinder(0.0108, 0.0136, 0.037, 11, 3).scale(1, 1, 1.75).translate(x + k * 0.0122, 0.0185, z + 0.004), at = toe.attributes.position;
      for (let i = 0; i < at.count; i++) {
        const ahead = Math.max(0, at.getZ(i) - z) / 0.03, low = 1 - at.getY(i) / 0.037;
        at.setXYZ(i, at.getX(i) - k * ahead * 0.004 * low, at.getY(i), at.getZ(i) + ahead * low * 0.009);
      }
      toe.computeVertexNormals();
      add(bone, tinted(toe, (_x, y, _z, into) => into.copy(hoof).multiplyScalar(0.8 + 0.3 * Math.sin(y * 520) + y * 9)));
      add(bone, tinted(shapes.sphere(1, 7, 5).scale(0.0048, 0.008, 0.006).translate(x + k * 0.0098, 0.054, z - 0.0245), hoof.getHex()));
    }
    if (!c.horns) continue;
    // (once and a bit round its ear: back, down, forward and out at the tip, ringed close at the root)
    const turns = 1.18, spine = [v(s * 0.012, 0.742, 0.378), v(s * 0.02, 0.775, 0.374)].concat(Array.from({ length: 20 }, (_, k) => {
      const t = (k + 0.6) / 19.6, a = 1.9 + t * turns * Math.PI * 2, r = 0.062 * (1 - 0.36 * t);
      return v(s * (0.024 + 0.022 * Math.min(1, t * 4) + 0.052 * t ** 1.5), 0.748 + Math.sin(a) * r - 0.012 * t, 0.386 + Math.cos(a) * r - 0.016 + 0.02 * t);
    }));
    const tone = new Color();
    add('head', tinted(taperTube(spine, (t) => 0.0205 * (1 - t) ** 0.62 * (1 + 0.075 * Math.sin(t * 150) * (1 - t)) + 0.0025, 84, 10),
      (x, y, z, into) => into.copy(horn).multiplyScalar(0.72 + 0.3 * fbm(x * 150, y * 150, z * 150, 2)).lerp(tone.set(0x4b4030), ramp(0.085, 0.115, Math.abs(x)) * 0.5)));
  }
  return pieces;
}

/** A sheep of coat `k` made: as it's seen near by, and from across a meadow. */
export function* sheepSkin(k: number): Generator<void, Skin, undefined> {
  const c = COATS[k % COATS.length], wool = woolParts(c), { legs, head } = bareParts(), { tones, woolly } = coatOf(c, wool, [...legs, ...head]), n = JOINTS.length, bits = features(c);
  const box = new Box3(v(-0.21, 0.024, -0.67), v(0.21, 0.83, 0.47)), face = new Box3(v(-0.075, 0.6, 0.34), v(0.075, 0.82, 0.57));
  const curl = (g: Geometry): Geometry => {
    // (wool has no lie to it: its strands wander where a hair's would be combed)
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (woolly(x, y, z) > 0) uv.setXY(i, uv.getX(i) * 0.8 + 0.6 * Math.sin(y * 74 + z * 31), uv.getY(i) * 0.5 + 0.6 * Math.sin(z * 83 + x * 57));
    }
    return g;
  };
  const body = curl(yield* pelt([...wool, ...legs, head[6]], box, 0.0105, tones, n, 0.026, RIG));
  yield;
  const mouth = (g: Geometry): Geometry => lipped(g, RIG, [0.6405, 0.5395], [0.6525, 0.486], 0.005);
  const skull = mouth(curl(yield* pelt([...head, ...wool.filter(({ bones: [[bone]] }) => bone === RIG.bone.get('head') || bone === RIG.bone.get('nape'))], face, 0.006, tones, n, undefined, RIG)));
  yield;
  // (wisps stood out of the fleece all round, so that its edge is wool and no line: fine ones, for broad ones are torn paper)
  const lies: Lies = (at, up, flow) => {
    if (woolly(at.x, at.y, at.z) < 0.004) return null;
    flow.set(flow.x * 3 + Math.sin(at.y * 90), -0.55, Math.sin(at.x * 110 + at.z * 70));
    return { long: at.z > 0.37 && at.y > 0.7 ? 0.007 : 0.0095, stands: 0.2, wide: 0.13, varies: 0.08, flat: true };
  };
  const near = whole([{ geometry: body }, { geometry: skull }, { geometry: fur(body, 11000, 71 + k, lies) }, { geometry: fur(skull, 700, 72 + k, lies) }, ...bits], RIG);
  yield;
  const apart = bits.filter(({ bone, geometry }) => bone?.startsWith('ear') || geometry.attributes.position.count > 2000);
  // (its locks no deeper than triangles this big can round)
  const shallow = woolParts(c, 0.35), hooves = hoofsAfar([1, -1].flatMap((s) => [[s > 0 ? 'pawL' : 'pawR', s * 0.074, 0.19], [s > 0 ? 'footL' : 'footR', s * 0.077, -0.288]] as const), 0.027, 0.048, c.hoof);
  const far = whole([{ geometry: mouth(yield* pelt([...shallow, ...legs, ...head], new Box3(box.min, v(0.21, 0.83, 0.57)), 0.022, coatOf(c, shallow, [...legs, ...head], true).tones, n, 0.03, RIG)) }, ...apart, ...hooves, eyeAfar(1, EYE, c.iris), eyeAfar(-1, EYE, c.iris)], RIG);
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.45, -0.02), 0.85);
  return { near, far, cells: [0.04, 0.062] };
}

const even = (n: number): number[] => Array.from({ length: TAIL }, () => n);
const STAND: Hold = {
  y: 0.494, z: -0.25, pelvis: 0.015, loin: -0.01, ribs: 0, neck: 0.06, head: 0.05, front: 0.18, wrist: 0, hind: -0.315, hock: 0, spread: 0, lids: 0.16,
  yaw: even(0), rise: [-1.0, -1.38, -1.5, -1.54],
};
// (on its knees: its shins folded under it, its haunches as high as it stands; half of it's the stand it comes from)
const KNELT: Hold = { ...STAND, y: 0.47, pelvis: 0.42, loin: 0.48, ribs: 0.5, neck: 0.42, head: 0.2, front: 0.2, wrist: -1.52, hind: -0.3, lids: 0.2 };

/** What she does of herself: crops fast and close with a tug at each bite, her nose going from side to side; chews with
 *  her jaw thrown out to one side; flicks an ear at a time, quick; and wags her tail in short bursts. */
function lives(now: Pose, t: number, { lie, feed, walk }: { lie: number; feed: number; walk: number }): Lively {
  const bites = t * 1.72 + 0.35 * Math.sin(t * 0.7), p = bites - Math.floor(bites), chew = now.chew ?? 0, hark = now.hark ?? 0, shake = now.shake ?? 0;
  // (every so often her nose comes up out of the grass a hand's breadth, and she chews what she has)
  const mouthful = feed * soft((Math.sin(t * 0.43) + Math.sin(t * 0.29 + 1.7) - 1.05) * 5), crops = feed * (1 - mouthful);
  const tug = bump(p, 0.42, 0.72) * crops, opens = bump(p, 0.05, 0.5) * crops;
  const sweep = crops * (0.3 * drifts(t, 2.6, 0.9, 3) + 0.06 * Math.sin(t * 2.9)), grinds = Math.max(chew, mouthful), round = t * 9.4 + 0.5 * Math.sin(t * 0.9);
  const ear = (salt: number): number => { const last = since(t, 2.4, 0.62, salt); return last && last.ago < 0.42 ? Math.sin(last.ago * 34) * (1 - last.ago / 0.42) * (0.55 + 0.2 * (last.which % 3)) : 0; };
  const left = ear(21), right = ear(57), turns = 0.16 * drifts(t, 3.7, 0.35, 8), wag = since(t, 7.5, 0.55, 33), wags = wag && wag.ago < 1.15 ? Math.sin(wag.ago * 27) * Math.sin(wag.ago / 1.15 * Math.PI) * 0.5 : 0;
  const shakes = Math.sin(t * 41) * shake;
  return {
    neck: -0.075 * tug - 0.17 * mouthful + 0.03 * crops * Math.sin(t * 0.8) - 0.1 * hark, head: -0.1 * tug + 0.045 * opens - 0.1 * mouthful + 0.012 * grinds * Math.sin(round) - 0.05 * hark,
    yaw: sweep, roll: crops * 0.07 * drifts(t, 1.9, 0.5, 12), jaw: 0.2 * opens + grinds * 0.05 * (1 + Math.cos(round)), grind: grinds * 0.14 * Math.sin(round) + 0.03 * tug,
    shiver: shakes * 0.3,
    earL: [-0.12 * walk + left * 0.55 + 0.22 * hark - 0.12 * lie + 0.5 * shakes, 0.5 * hark + turns + left * 0.3, left * 0.35],
    earR: [-0.12 * walk + right * 0.55 + 0.22 * hark - 0.12 * lie - 0.5 * shakes, 0.5 * hark - turns * 0.7 + right * 0.3, right * 0.35],
    swing: (k) => (wags * (0.5 + 0.3 * k) + 0.05 * Math.sin(t * 1.1 - k * 0.7)) * (1 - 0.7 * lie), lifts: Math.abs(wags) * 0.5,
  };
}

export const SHEEP: Kind = {
  rig: RIG, size: 1.17, head: 1, unit: 2.1, stride: 0.56, pace: 1.12, planted: 0.64, lift: 0.046, supple: 0.9, lids: 1.5, flop: 0.34,
  gait: { nods: 0.085, surge: 0.007, barrel: 0.011, folds: 0.5, flicks: 0, level: 1, heels: 0.3, tucks: 0.92 },
  holds: {
    stand: STAND, sit: STAND, stretch: { ...STAND, y: 0.5, pelvis: 0.16, loin: 0.2, ribs: 0.1, neck: -0.2, head: -0.25, front: 0.29, wrist: 0.2, hind: -0.41, lids: 0.6 },
    walk: { ...STAND, y: 0.487, neck: 0.3, head: 0.12 },
    lie: { y: 0.215, z: -0.25, pelvis: -0.05, loin: -0.04, ribs: 0, neck: 0.1, head: 0.08, front: 0.25, wrist: -1.57, hind: -0.07, hock: 1.5, spread: 0.025, lids: 0.4, yaw: [0.2, 0.3, 0.5, 0.7], rise: [-1.15, -1.3, -0.75, -0.25] },
    feed: { ...STAND, y: 0.482, z: -0.262, pelvis: 0.13, loin: 0.24, ribs: 0.36, neck: 2.36, head: 1.06, front: 0.22, wrist: 0.1, hind: -0.325, lids: 0.3 },
  },
  waves: { tip: 0.3, root: 0.1, lags: 0.9, laid: 0.3 }, lives,
};
SHEEP.holds.kneel = halfway(KNELT, STAND);
