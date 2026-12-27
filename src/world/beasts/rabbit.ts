// The rabbit of the little wood: sculpted crouched, as it mostly is, brown with a russet nape, a pale belly and a white
// scut. It goes in hops: its long hind feet push it off, it flies stretched out, comes down on its fore feet and swings
// the hind ones up beside them. Stopped it nibbles, sits up on its haunches to look, washes its face with both paws, and
// lies in a loaf. From Kenneth: "add a bunny and burrow, that lives in forest".
import { Bone, Box3, Color, Geometry, Material, Node, Skeleton, Sphere } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import type { Part } from '../../entities/models/sdf';
import { fbm } from '../decorCarve';
import { tinted } from '../houseKit';
import type { Pose } from '../animals';
import { Bodies } from './bodies';
import { Footfalls } from './footfalls';
import { clamp01, eyeOf, fur, leaf, partsOn, pelt, ramp, rigOf, v, whole, type Joint, type Lies, type P3, type Piece, type Tones } from './pelt';
import type { Skin } from './quadruped';

/** its joints as it crouches: its hind foot lies flat from its hock to its toes, its ears stand in two pieces */
const JOINTS: Joint[] = [
  ['pelvis', null, [0, 0.098, -0.078]], ['loin', 'pelvis', [0, 0.112, -0.022]], ['ribs', 'loin', [0, 0.1, 0.034]],
  ['neck', 'ribs', [0, 0.114, 0.082]], ['head', 'neck', [0, 0.146, 0.108]], ['lids', 'head', [0, 0.1665, 0.1345]], ['nose', 'head', [0, 0.151, 0.174]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`ear${n}`, 'head', [s * 0.0125, 0.184, 0.112]], [`tip${n}`, `ear${n}`, [s * 0.0195, 0.232, 0.096]],
    [`shoulder${n}`, 'ribs', [s * 0.026, 0.088, 0.066]], [`elbow${n}`, `shoulder${n}`, [s * 0.03, 0.05, 0.05]], [`paw${n}`, `elbow${n}`, [s * 0.024, 0.011, 0.079]],
    [`hip${n}`, 'pelvis', [s * 0.034, 0.098, -0.066]], [`stifle${n}`, `hip${n}`, [s * 0.053, 0.074, 0.002]], [`hock${n}`, `stifle${n}`, [s * 0.046, 0.017, -0.079]],
  ]),
  ['tail0', 'pelvis', [0, 0.092, -0.142]],
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);
const EYE = { x: 0.0215, y: 0.1665, z: 0.1345, r: 0.0088, out: 1.22, pupil: [0.6, 0.6], open: 0.95 } as const;
/** where the ball of its long hind foot is, it turns on that to push off (y, z) */
const TOE = [0.008, -0.004] as const;

function bodyParts(): Part[] {
  const parts: Part[] = [
    egg('ribs', [0, 0.089, 0.036], [0.041, 0.046, 0.064], 0.03), egg('loin', [0, 0.101, -0.024], [0.05, 0.057, 0.066], 0.035),
    egg('pelvis', [0, 0.091, -0.082], [0.054, 0.066, 0.062], 0.035), egg('ribs', [0, 0.083, 0.077], [0.032, 0.038, 0.027], 0.02),
    limb('neck', [0, 0.098, 0.072], [0, 0.14, 0.106], 0.034, 0.0255, 0.02),
    egg('tail0', [0, 0.099, -0.149], [0.021, 0.024, 0.021], 0.008),
  ];
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const at = (name: string): P3 => AT.get(name + n)!;
    parts.push(
      egg(`shoulder${n}`, [s * 0.028, 0.078, 0.06], [0.0165, 0.03, 0.024], 0.016), limb(`shoulder${n}`, [s * 0.029, 0.07, 0.058], at('elbow'), 0.0165, 0.0115, 0.01),
      limb(`elbow${n}`, at('elbow'), at('paw'), 0.0112, 0.0082, 0.007), egg(`paw${n}`, [s * 0.024, 0.0088, 0.087], [0.0092, 0.0088, 0.0165], 0.005),
      // (its haunch: the great round of its thigh)
      egg(`hip${n}`, [s * 0.044, 0.079, -0.048], [0.027, 0.052, 0.055], 0.016), limb(`stifle${n}`, at('stifle'), at('hock'), 0.0165, 0.0095, 0.01),
      limb(`hock${n}`, [s * 0.046, 0.0125, -0.08], [s * 0.047, 0.0098, 0.004], 0.0108, 0.0098, 0.006), egg(`hock${n}`, [s * 0.047, 0.009, 0.013], [0.0115, 0.009, 0.0155], 0.005),
    );
  }
  return parts;
}

/** Its head, meshed finer: a high round skull, a blunt muzzle, full cheeks. */
function headParts(): Part[] {
  const parts: Part[] = [
    limb('neck', [0, 0.112, 0.082], [0, 0.146, 0.11], 0.03, 0.0245, 0.02), egg('head', [0, 0.16, 0.124], [0.0262, 0.0272, 0.0335], 0.012),
    limb('head', [0, 0.163, 0.138], [0, 0.152, 0.163], 0.0195, 0.0118, 0.01), egg('head', [0, 0.1425, 0.146], [0.0165, 0.013, 0.02], 0.01),
  ];
  for (const s of [1, -1]) parts.push(
    egg('head', [s * 0.0155, 0.1525, 0.134], [0.015, 0.017, 0.02], 0.01), egg('head', [s * 0.0062, 0.1465, 0.1645], [0.0082, 0.0078, 0.0085], 0.005),
    egg('head', [s * 0.0185, 0.1755, 0.133], [0.0088, 0.0052, 0.0105], 0.007),
  );
  return parts;
}

const BACK = new Color(0x7a5c3f), DARK = new Color(0x3d2d20), FLANK = new Color(0x9a8062), NAPE = new Color(0xa8683a), PALE = new Color(0xe9dfcc), WHITE = new Color(0xfbf7ee), PINK = new Color(0xc48f80);
/** Its coat by where on it a point is: brown grizzled darker down its back, greyer at its flanks, russet behind its ears. */
const coat: Tones = (at, normal, into) => {
  const { x, y, z } = at, ax = Math.abs(x), wander = (fbm(x * 38 + 3, y * 38, z * 38, 2) - 0.5) * 0.02;
  into.copy(FLANK).lerp(BACK, ramp(-0.25, 0.75, normal.y));
  if (z < -0.134 && y > 0.06) { into.lerp(WHITE, ramp(0.35, -0.2, normal.y) * 0.98 + ramp(-0.146, -0.156, z) * 0.7); if (normal.y > 0.35) into.lerp(DARK, ramp(0.35, 0.8, normal.y) * 0.8); } else {
    into.lerp(NAPE, ramp(0.028, 0.012, Math.hypot(x * 0.8, (y - 0.142) * 0.9, (z - 0.074) * 0.8) - 0.012) * ramp(0, 0.4, normal.y) * 0.9);
    into.lerp(DARK, ramp(0.022, 0.004, ax + wander) * ramp(0.4, 0.9, normal.y) * (z < 0.06 ? 0.42 : 0.18));
    let pale = Math.max(ramp(-0.35, -0.8, normal.y) * (y > 0.03 ? 1 : 0.4), ramp(0.066, 0.052, y + wander) * ramp(0.02, 0.0, Math.abs(z - 0.01) - 0.05) * ramp(0.04, 0.03, ax));
    if (z > 0.095 && y > 0.125) {
      // (its face: a pale ring round each eye, a pale chin and lips)
      const ring = Math.hypot((ax - EYE.x) * 0.5, y - EYE.y, z - EYE.z);
      pale = Math.max(pale, ramp(0.0148, 0.0118, ring) * 0.42, ramp(0.1455, 0.139, y) * 0.9, ramp(0.165, 0.172, z) * ramp(0.156, 0.149, y) * 0.8);
      if (ring < 0.0104) { into.copy(DARK).multiplyScalar(0.45); return; }
      into.lerp(DARK, ramp(0.012, 0.004, ax) * ramp(0.17, 0.178, y) * 0.35);
    }
    into.lerp(PALE, clamp01(pale));
  }
  // (grizzled: each hair banded, dark and light)
  into.multiplyScalar(0.8 + 0.4 * fbm(x * 330, y * 190, z * 150, 2));
};

const lies: Lies = (at, up, flow) => {
  const { x, y, z } = at;
  if (y < 0.022) return { long: 0.007, stands: 0.2, wide: 0.2 };
  if (z < -0.134 && y > 0.06) { flow.y = 0.5; flow.z = -1; return { long: 0.019, stands: 0.75, wide: 0.16 }; }
  flow.z = -1;
  flow.y = y < 0.06 ? -0.8 : -0.12;
  if (z > 0.112 && y > 0.125) return Math.hypot((Math.abs(x) - EYE.x) * 0.5, y - EYE.y, z - EYE.z) < 0.0125 ? null : { long: 0.007, stands: 0.2, wide: 0.2 };
  return { long: up.y < -0.3 ? 0.014 : 0.0125, stands: 0.24, wide: 0.17 };
};

/** Its ears, its eyes, its twitching nose, its split lip and its whiskers. */
function features(): Piece[] {
  const pieces: Piece[] = [], add = (bone: string, geometry: Geometry): void => { pieces.push({ bone, geometry }); };
  const back = new Color(0x83644a), edge = new Color(0x4a3626), inner = new Color(0xc58f80), deep = new Color(0x7a564a);
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    // (each long and hollow, broadest past its middle, dark at its tip; bent where its two bones meet)
    const spine = [[0.011, 0.1735, 0.116], [0.0145, 0.198, 0.108], [0.0195, 0.232, 0.096], [0.0235, 0.26, 0.0855], [0.0255, 0.2795, 0.08]].map(([x, y, z]) => v(s * x, y, z));
    const wide = (t: number): number => 0.0165 * Math.min(1, 0.62 + t * 0.95) * Math.sqrt(Math.max(0, 1 - t ** 2.6)) + 0.0007;
    for (const g of leaf(spine, wide, v(s * 0.55, 0.1, 1), 1.15, (_x, y, _z, into) => into.copy(back).lerp(edge, ramp(0.258, 0.274, y)), (_x, y, _z, into) => into.copy(inner).lerp(deep, ramp(0.225, 0.185, y)).lerp(edge, ramp(0.266, 0.278, y) * 0.7))) {
      // (cut where it bends, each length on its own bone)
      const p = g.attributes.position, low: number[] = [], high: number[] = [], { index } = g;
      for (let i = 0; i < (index?.count ?? p.count); i += 3) { const [a, b, c] = [0, 1, 2].map((k) => index?.getX(i + k) ?? i + k); ((p.getY(a) + p.getY(b) + p.getY(c)) / 3 < 0.232 ? low : high).push(a, b, c); }
      for (const [bone, faces] of [[`ear${n}`, low], [`tip${n}`, high]] as const) {
        const half = new Geometry();
        for (const name of ['position', 'normal', 'uv', 'color']) half.setAttribute(name, g.attributes[name].clone());
        half.setIndex([...faces]);
        add(bone, half);
      }
    }
    pieces.push(...eyeOf(s, EYE, 0x3a2114, 0x8a7052));
    for (let k = 0; k < 7; k++) {
      const from = v(s * 0.0085, 0.1475 + (k % 3) * 0.0018, 0.1665 - (k % 2) * 0.003), out = 0.55 + k * 0.14, to = from.clone().add(v(s * 0.036 * Math.sin(out), -0.008 + k * 0.0032, 0.03 * Math.cos(out) * 0.6));
      add('nose', tinted(taperTube([from, from.clone().lerp(to, 0.5).add(v(0, 0.002, 0)), to], (t) => 0.00028 * (1 - t) + 0.00005, 4, 3), 0xe8e0d2));
    }
  }
  add('nose', tinted(shapes.sphere(1, 10, 8).scale(0.0056, 0.0036, 0.0036).translate(0, 0.1535, 0.1738), (x, y, _z, into) => into.copy(PINK).multiplyScalar(Math.abs(Math.abs(x) - 0.0026) < 0.0011 && y < 0.1535 ? 0.35 : 0.8)));
  add('nose', tinted(taperTube([v(0, 0.1505, 0.1742), v(0, 0.146, 0.1728), v(0, 0.1415, 0.1685)], () => 0.0007, 5, 4), 0x5c3a30));
  return pieces;
}

/** The rabbit made: as it's seen near by, and from across the wood. */
export function* rabbitSkin(): Generator<void, Skin, undefined> {
  const n = JOINTS.length, parts = bodyParts(), head = headParts(), bits = features();
  const box = new Box3(v(-0.085, -0.002, -0.18), v(0.085, 0.172, 0.12)), face = new Box3(v(-0.045, 0.1, 0.055), v(0.045, 0.2, 0.185));
  const body = yield* pelt(parts, box, 0.0052, coat, n, undefined, RIG);
  const skull = yield* pelt(head, face, 0.0034, coat, n, undefined, RIG);
  yield;
  const near = whole([{ geometry: body }, { geometry: skull }, { geometry: fur(body, 4200, 71, lies, coat) }, { geometry: fur(skull, 700, 72, lies, coat) }, ...bits], RIG);
  yield;
  const ears = bits.filter(({ bone }) => /^(ear|tip)/.test(bone!));
  const far = whole([{ geometry: yield* pelt([...parts, ...head], new Box3(box.min, v(0.085, 0.205, 0.185)), 0.0125, coat, n, undefined, RIG) }, ...ears], RIG);
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.13, 0), 0.32);
  return { near, far };
}

/** how big it is over the frame it's sculpted in: a big wild rabbit, or it's lost in the wood's grass */
const SIZE = 1.3;
/** a hop's length as it potters and as it bolts (m), how high it goes, and at what speeds (m/s) */
const HOP = { short: 0.3, long: 1.15, low: 0.045, high: 0.16, slow: 0.6, fast: 4.4 };
/** when in a hop (0 to 1) its hind feet leave the ground and come down again, and its fore feet */
const HIND = [0.26, 0.84] as const, FORE = [0.05, 0.68] as const;
const smooth = (a: number, b: number, x: number): number => ramp(a, b, x);
const TAU = Math.PI * 2;

/** The rabbit on its bones. */
export class Rabbit {
  readonly root = new Node();
  readonly pieces = { stride: HOP.short };
  /** (its feet go by its hops, not one at a time: these only say whether it's at rest) */
  readonly steps = new Footfalls([], { pace: 1, speed: 1, stride: 1, planted: 0.5, out: 0 });
  private readonly bones: Bone[];
  private readonly bodies: Bodies;
  private was = 0;
  /** how far through a hop it is (0 at rest), and how long this one is (m) */
  private hop = 0;
  private effort = 0;
  private far = HOP.short;

  constructor(skin: Skin, material: Material) {
    this.bones = JOINTS.map(([name]) => { const bone = new Bone(); bone.name = name; return bone; });
    JOINTS.forEach(([, parent, at], k) => {
      const from = parent ? AT.get(parent)! : [0, 0, 0];
      this.bones[k].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      (parent ? this.bones[RIG.bone.get(parent)!] : this.root).add(this.bones[k]);
    });
    this.root.updateMatrixWorld(true);
    this.bodies = new Bodies(skin, material, this.root, new Skeleton(this.bones));
    this.root.scale.setScalar(SIZE);
  }

  seenFrom(metres: number): void { this.bodies.seenFrom(metres); }
  private bone(name: string): Bone { return this.bones[RIG.bone.get(name)!]; }

  pose(now: Pose): void {
    const dt = Math.min(0.1, Math.max(0, now.t - this.was)), { t } = now, speed = now.going?.speed ?? 0, turns = Math.abs(now.going?.turn ?? 0);
    this.was = t;
    // (a hop once begun is finished; turned on the spot it shuffles round in small ones)
    const goes = speed > 0.04 || turns > 0.5, quick = clamp01((speed - HOP.slow) / (HOP.fast - HOP.slow));
    if (goes || this.hop > 0) {
      const wants = speed > 0.04 ? HOP.short + (HOP.long - HOP.short) * quick : 0.04;
      if (this.hop === 0) this.far = wants; else this.far += (wants - this.far) * Math.min(1, dt * 6);
      // A sudden stop must not collapse the arc or strand a stretched leg in midair.
      if (!this.hop) this.effort = quick;
      const on = this.hop + dt * Math.min(4.2, Math.max(speed / Math.max(0.2, this.far), 1.7 + this.effort * 1.6));
      if (on >= 1) this.effort = quick;
      this.hop = on >= 1 ? (goes ? on - 1 : 0) : on;
    }
    this.steps.resting = this.hop === 0;
    const u = this.hop, far = this.far / SIZE, much = clamp01(this.far / HOP.short), wave = Math.sin(u * TAU);
    const still = this.hop === 0 ? 1 : 0;
    const tuck = now.tuck ?? 0, grounded = (1 - tuck) * (1 - smooth(0.02, 0.7, speed));
    const lie = now.lie * grounded, wash = (now.wash ?? 0) * (1 - lie) * grounded, up = Math.max(now.sit * grounded, wash) * (1 - lie);
    const stretch = (now.stretch ?? 0) * (1 - lie) * (1 - up) * grounded, feed = now.feed * (1 - lie) * (1 - up) * grounded;
    // While the paws are busy washing the muzzle, keep the head over them. In the
    // tunnel there's room for a slight glance but not for turning to face the pursuer.
    const glance = now.look * (1 - wash) * (1 - 0.84 * tuck) * (1 - 0.7 * quick);
    // --- its trunk: slow as it gathers itself and on through the air, up off its hind feet and down onto its fore ones
    const lags = -wave * 0.085 * far, flight = clamp01((u - 0.23) / 0.45);
    const gather = Math.sin(Math.PI * smooth(0, 0.23, u)) + Math.sin(Math.PI * smooth(0.68, 1, u));
    const high = (HOP.low + (HOP.high - HOP.low) * this.effort) / SIZE * 4 * flight * (1 - flight) * much * (1 - 0.93 * tuck) - 0.012 * gather * much;
    const open = smooth(0.08, 0.36, u) * (1 - smooth(0.46, 0.78, u)) * much, breath = Math.sin(t * 5.2) * 0.5;
    const pitch = (-Math.sin(clamp01(u / 0.56) * Math.PI) * 0.3 + Math.sin(clamp01((u - 0.5) / 0.42) * Math.PI) * 0.27) * much * (1 - 0.8 * tuck);
    const pelvis = this.bone('pelvis'), py = 0.098 + high + open * 0.018 - lie * 0.018 - up * 0.012 - stretch * 0.01, pz = -0.078 + lags - up * 0.012 - stretch * 0.03;
    const tips = pitch - open * 0.02 - up * 0.72 + stretch * 0.2;
    pelvis.position.set(0, py, pz);
    pelvis.rotation.set(tips, 0, 0);
    // (its back humped as it crouches, straight as it flies)
    this.bone('loin').rotation.set(-open * 0.1 - up * 0.2 + feed * 0.1 - stretch * 0.1 + 0.012 * breath, glance * 0.1 * (1 - up), 0);
    const bends = -open * 0.1 - up * 0.22 + feed * 0.17 + stretch * 0.2;
    this.bone('ribs').rotation.set(bends, glance * 0.14, 0);
    this.bone('ribs').scale.set(1 + 0.015 * breath, 1, 1);
    // (its head kept level whatever its back does; down to the grass, and up again; washing, nodded into its paws)
    const loin = this.bone('loin').rotation.x, spine = tips + loin + bends;
    // Short pairs of strokes with a pause at the chin to wet both paws.
    const stroke = t * 8.8, rubbing = smooth(-0.72, -0.28, Math.cos(stroke / 3));
    const rubs = (rubbing * (1 + Math.cos(stroke)) - 1) * wash;
    const neck = feed * (0.99 + 0.045 * Math.sin(t * 11)) + open * 0.32 + stretch * 0.4 + wash * 0.25 - lie * 0.12 - up * 0.05 + tuck * 0.28;
    this.bone('neck').rotation.set(neck - (spine - feed * 0.25) * 0.62, glance * 0.4, 0);
    this.bone('head').rotation.set(-(spine - feed * 0.25) * 0.38 + feed * 0.08 - open * 0.22 - stretch * 0.5 + wash * 0.37 - rubs * 0.14 - tuck * 0.11, glance * 0.5 + wash * 0.08 * Math.sin(stroke / 3), wash * 0.06 * Math.sin(stroke / 3));
    // (its nose never still, quicker when it's on the look-out; its jaw goes side to side as it chews)
    const twitch = (Math.sin(t * 23) * (1 - up) + Math.sin(t * 34) * up) * (0.1 + 0.9 * smooth(-0.76, -0.4, Math.sin(t * 0.7)));
    this.bone('nose').position.set(0.0009 * feed * Math.sin(t * 17), 0.005 + 0.0011 * twitch, 0.066);
    const blink = Math.max(0, 1 - Math.abs(((t * 0.13) % 1) - 0.5) * 46);
    this.bone('lids').rotation.x = Math.min(1, Math.max(blink, wash * 0.7, lie * 0.55, stretch * 0.7)) * 1.35;
    // (its ears up and turning as it listens, laid along its back as it runs, half down as it feeds or rests)
    const laid = Math.max(tuck * 1.22, quick * 0.75, this.effort * 0.94 * Math.sin(Math.PI * u), feed * 0.35, lie * 0.95, wash * 0.7, stretch * 0.8, 0.26 * Math.sin(Math.PI * u)), flops = Math.sin(u * TAU - 1) * 0.15 * Math.sin(Math.PI * u) * (1 - tuck);
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const listens = Math.max(0, Math.sin(t * (s > 0 ? 0.71 : 0.53) + s)) ** 14, flick = Math.max(0, Math.sin(t * 0.37 + s * 2)) ** 60 * Math.sin(t * 40);
      const free = clamp01(1 - laid), towards = Math.max(0, s * glance);
      this.bone(`ear${n}`).rotation.set(-laid - flops * 0.6 - 0.08, s * Math.max(listens * 0.82, towards * 0.6) * free, -s * (0.05 + laid * 0.1) + flick * 0.25 * free);
      this.bone(`tip${n}`).rotation.set(-laid * 0.16 - flops, 0, 0);
    }
    this.bone('tail0').rotation.set(0.35 * open + quick * 0.5 * (1 - still) - lie * 0.2, 0, Math.max(0, Math.sin(t * 1.1)) ** 30 * Math.sin(t * 28) * 0.4);

    // --- its feet: held where they came down till they push off, then swung on to where they come down next
    const hind = smooth(HIND[0], HIND[1], u), fore = u < FORE[0] ? 0 : smooth(FORE[0], FORE[1], u), cos = Math.cos, sin = Math.sin;
    const keep = (z: number, most: number): number => Math.max(-most, Math.min(most, z));
    const air = (from: number, to: number): number => Math.sin(clamp01((u - from) / (to - from)) * Math.PI);
    const hindZ = keep((hind - u) * far, 0.15 + open * 0.02), foreZ = keep((fore - u) * far, 0.1);
    const hindY = high * 0.92 * smooth(HIND[0], HIND[0] + 0.08, u) * (1 - smooth(HIND[1] - 0.14, HIND[1], u)) + air(...HIND) * 0.02 * much, foreY = (high * smooth(FORE[0], 0.3, u) + 0.03 * much * air(...FORE)) * (1 - smooth(0.58, FORE[1], u));
    // (its foot rolls up onto its toes as it pushes, trails sole up, and comes down flat)
    const rolls = smooth(0.06, HIND[0], u) * (1 - smooth(0.42, 0.74, u)) * 1.35 * much;
    const base = AT.get('pelvis')!, chest = this.along(py, pz, tips, loin), ribs = AT.get('ribs')!;
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const hip = AT.get(`hip${n}`)!, stifle = AT.get(`stifle${n}`)!, hock = AT.get(`hock${n}`)!, dy = hip[1] - base[1], dz = hip[2] - base[2];
      const top: [number, number] = [py + dy * cos(tips) - dz * sin(tips), pz + dy * sin(tips) + dz * cos(tips)];
      const toe = [TOE[0] + hindY, TOE[1] + hindZ + up * 0.006], hy = hock[1] - TOE[0], hz = hock[2] - TOE[1];
      const heel: [number, number] = [toe[0] + hy * cos(rolls) - hz * sin(rolls), toe[1] + hy * sin(rolls) + hz * cos(rolls)];
      const [t1, t2] = bent(top, heel, [hip, stifle, hock], 1);
      this.bone(`hip${n}`).rotation.set(t1 - tips, 0, s * up * 0.06);
      this.bone(`stifle${n}`).rotation.x = t2 - t1;
      this.bone(`hock${n}`).rotation.x = rolls - t2;

      const shoulder = AT.get(`shoulder${n}`)!, elbow = AT.get(`elbow${n}`)!, paw = AT.get(`paw${n}`)!, sy = shoulder[1] - ribs[1], sz = shoulder[2] - ribs[2];
      const from: [number, number] = [chest[0] + sy * cos(spine) - sz * sin(spine), chest[1] + sy * sin(spine) + sz * cos(spine)];
      // (one lands a moment before the other; sat up they hang before its chest, or go over its face)
      const apart = s * 0.012 * much * smooth(0.02, 0.5, speed), hangs: [number, number] = [from[0] - 0.052, from[1] + 0.034];
      const face: [number, number] = [from[0] + 0.03 + 0.02 * rubs + s * 0.004 * rubbing * Math.sin(stroke), from[1] + 0.054 + 0.006 * rubs];
      const ground: [number, number] = [paw[1] + foreY, paw[2] + foreZ + apart + stretch * 0.045 + lie * -0.012], raised = Math.max(0, up);
      const wants: [number, number] = [0, 1].map((k) => { const h = hangs[k] + (face[k] - hangs[k]) * wash; return ground[k] + (h - ground[k]) * raised; }) as [number, number];
      const [a1, a2] = bent(from, wants, [shoulder, elbow, paw], -1);
      this.bone(`shoulder${n}`).rotation.set(a1 - spine, 0, -s * wash * 0.22);
      this.bone(`elbow${n}`).rotation.x = a2 - a1;
      this.bone(`paw${n}`).rotation.x = -a2 * (1 - raised * 0.6) + smooth(FORE[0], 0.24, u) * (1 - smooth(0.36, FORE[1], u)) * 0.8 * much + raised * 0.5 * (1 - wash);
    }
  }

  /** Where its ribs' joint is with its pelvis there and its back so bent (y, z). */
  private along(py: number, pz: number, tips: number, loin: number): [number, number] {
    const next = (at: [number, number], one: string, two: string, a: number): [number, number] => {
      const p = AT.get(one)!, q = AT.get(two)!, dy = q[1] - p[1], dz = q[2] - p[2];
      return [at[0] + dy * Math.cos(a) - dz * Math.sin(a), at[1] + dy * Math.sin(a) + dz * Math.cos(a)];
    };
    return next(next([py, pz], 'pelvis', 'loin', tips), 'loin', 'ribs', tips + loin);
  }
}

/** How far a limb's two lengths turn from as they're sculpted (rad, about x) for its end to be at `to`, its top at
 *  `top`, its joint bent ahead (1) or behind (-1). */
function bent(top: readonly [number, number], to: readonly [number, number], [a, b, c]: readonly P3[], way: number): [number, number] {
  const one = Math.hypot(b[1] - a[1], b[2] - a[2]), two = Math.hypot(c[1] - b[1], c[2] - b[2]), dy = to[0] - top[0], dz = to[1] - top[1];
  const far = Math.min((one + two) * 0.995, Math.max(Math.abs(one - two) + 1e-3, Math.hypot(dy, dz))), line = Math.atan2(dz, dy);
  const first = line - way * Math.acos(Math.max(-1, Math.min(1, (one * one + far * far - two * two) / (2 * one * far))));
  const ky = top[0] + Math.cos(first) * one, kz = top[1] + Math.sin(first) * one;
  const second = Math.atan2(top[1] + Math.sin(line) * far - kz, top[0] + Math.cos(line) * far - ky);
  const turn = (x: number): number => Math.atan2(Math.sin(x), Math.cos(x));
  return [turn(first - Math.atan2(b[2] - a[2], b[1] - a[1])), turn(second - Math.atan2(c[2] - b[2], c[1] - b[1]))];
}
