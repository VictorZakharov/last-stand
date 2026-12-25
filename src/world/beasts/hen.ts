// The yard's hens: a soft body under laid feathers on two scaled legs, folded wings, a tail fanned up, a comb and
// wattles; and how any fowl goes about (`Fowl`: the roosters too, rooster.ts). One walks with its head held still in the air as its body goes on under
// it, then thrown forward; it pecks, scratches the earth back, shakes its feathers up and looks about.
import { Bone, Box3, Color, Geometry, Material, Node, Quat, Skeleton, Sphere, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import type { Part } from '../../entities/models/sdf';
import type { Pose } from '../animals';
import { Bodies } from './bodies';
import { Footfalls } from './footfalls';
import { fbm } from '../decorCarve';
import { tinted } from '../houseKit';
import { clamp01, eyeOf, fur, leaf, partsOn, pelt, ramp, rigOf, v, whole, type Joint, type Lies, type P3, type Piece, type Rig, type Tones } from './pelt';
import type { Skin } from './quadruped';

/** its joints as it stands */
const JOINTS: Joint[] = [
  ['body', null, [0, 0.222, 0]], ['tail', 'body', [0, 0.258, -0.088]], ['neck', 'body', [0, 0.25, 0.07]], ['nape', 'neck', [0, 0.315, 0.102]],
  ['head', 'nape', [0, 0.378, 0.104]], ['lids', 'head', [0, 0.386, 0.122]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`wing${n}`, 'body', [s * 0.056, 0.258, 0.048]], [`hip${n}`, 'body', [s * 0.036, 0.186, 0.012]],
    [`hock${n}`, `hip${n}`, [s * 0.037, 0.094, -0.03]], [`foot${n}`, `hock${n}`, [s * 0.037, 0.011, 0.004]],
  ]),
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);
const EYE = { x: 0.0155, y: 0.386, z: 0.1215, r: 0.0056, out: 1.2, pupil: [0.52, 0.52], open: 0.75 } as const;

const COATS = [
  { back: 0x9a4f24, side: 0xb06a35, breast: 0xc98d54, hackle: 0xb8662c, tail: 0x3a1d12, edge: 0.55 },
  { back: 0xeee7d8, side: 0xf3ede1, breast: 0xf6f1e6, hackle: 0xf4eddd, tail: 0xe2d9c6, edge: 0.8 },
];
type Coat = typeof COATS[number];

function bodyParts(): Part[] {
  const parts: Part[] = [
    egg('body', [0, 0.222, 0.02], [0.07, 0.076, 0.094], 0.04), egg('body', [0, 0.232, 0.072], [0.054, 0.064, 0.048], 0.04),
    egg('body', [0, 0.243, -0.066], [0.048, 0.046, 0.056], 0.04), egg('body', [0, 0.196, -0.05], [0.048, 0.044, 0.05], 0.035),
    limb('neck', [0, 0.25, 0.07], [0, 0.318, 0.1], 0.047, 0.029, 0.035),
    limb('nape', [0, 0.312, 0.098], [0, 0.372, 0.104], 0.0285, 0.0185, 0.02),
    egg('head', [0, 0.383, 0.112], [0.0185, 0.0185, 0.0235], 0.01),
  ];
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    parts.push(
      // (its wing folded to its side, the drumstick's feathers)
      egg(`wing${n}`, [s * 0.063, 0.238, -0.005], [0.0165, 0.042, 0.074], 0.008), egg(`wing${n}`, [s * 0.052, 0.236, -0.078], [0.009, 0.02, 0.042], 0.008),
      egg(`hip${n}`, [s * 0.038, 0.168, 0.008], [0.029, 0.042, 0.035], 0.022), limb(`hip${n}`, [s * 0.037, 0.15, 0], AT.get(`hock${n}`)!, 0.022, 0.0082, 0.01),
    );
  }
  return parts;
}

export const SHANK = 0xd3993c;
/** A fowl's scaled legs, on the joints of `rig`: the shank, three toes ahead and one behind. */
export function* shanks(rig: Rig): Generator<void, Geometry, undefined> {
  const parts: Part[] = [], { at: AT } = rig, { egg, limb } = partsOn(rig), high = AT.get('hockL')![1];
  for (const [n] of [['L', 1], ['R', -1]] as const) {
    const [hx, hy, hz] = AT.get(`hock${n}`)!, [x, y, z] = AT.get(`foot${n}`)!;
    parts.push(egg(`hock${n}`, [hx, hy, hz], [0.0088, 0.0098, 0.0095], 0.004), limb(`hock${n}`, [hx, hy, hz], [x, y + 0.004, z], 0.0076, 0.0068, 0.004));
    for (const [turn, long] of [[0, 0.054], [0.62, 0.045], [-0.62, 0.045], [Math.PI, 0.026]]) {
      const tip: P3 = [x + Math.sin(turn) * long, 0.0055, z + Math.cos(turn) * long], mid: P3 = [x + Math.sin(turn) * long * 0.5, 0.0085, z + Math.cos(turn) * long * 0.5];
      parts.push(limb(`foot${n}`, [x, y, z], mid, 0.0068, 0.0055, 0.003), limb(`foot${n}`, mid, tip, 0.0056, 0.004, 0.003));
    }
  }
  const tones: Tones = (at, _n, into) => { into.set(SHANK).multiplyScalar(0.82 + 0.3 * ramp(-0.3, 0.5, Math.sin(at.y * 620)) * ramp(0.012, 0.02, at.y)); };
  return yield* pelt(parts, new Box3(v(-0.095, -0.002, -0.055), v(0.095, high + 0.014, 0.075)), 0.0036, tones, rig.joints.length, 0.004);
}

function coatOf(c: Coat): Tones {
  const back = new Color(c.back), side = new Color(c.side), breast = new Color(c.breast), hackle = new Color(c.hackle), red = new Color(0xb3261d), tail = new Color(c.tail);
  return (at, normal, into) => {
    const { x, y, z } = at;
    into.copy(side).lerp(back, ramp(0.1, 0.8, normal.y)).lerp(breast, ramp(0.05, 0.09, z) * ramp(0.28, 0.24, y));
    into.lerp(hackle, ramp(0.262, 0.29, y + (z - 0.07) * 0.25) * ramp(0.02, 0.05, z)).lerp(tail, ramp(-0.09, -0.115, z) * 0.7);
    // (its bare red face round the eye)
    if (y > 0.36 && z > 0.112) into.lerp(red, ramp(0.0165, 0.012, Math.hypot(y - 0.381, (z - 0.124) * 0.85)));
    if (y < 0.112) into.lerp(new Color(SHANK), ramp(0.108, 0.1, y));
    into.multiplyScalar(0.84 + 0.3 * fbm(x * 90, y * 90, z * 60, 2));
  };
}

const laid = (edge: number): Lies => (at, _up, flow) => {
  const { x, y, z } = at;
  if (y < 0.118 || (y > 0.366 && z > 0.112)) return null;
  flow.x *= 0.3;
  flow.y = -0.35;
  flow.z = -1;
  // (its hackles long and narrow down its neck, small over its head)
  if (y > 0.355) return { long: 0.012, stands: 0.1, wide: 0.28, edge: 1 };
  if (y > 0.262 && z > 0.035) { flow.y = -1; flow.z = z > 0.1 ? 0.1 : -0.35; return { long: 0.036, stands: 0.11, wide: 0.2, edge: 1.12 }; }
  if (z > 0.07) { flow.y = -1; flow.z = -0.35; return { long: 0.025, stands: 0.1, wide: 0.42, edge }; }
  if (y < 0.19) { flow.y = -0.9; return { long: 0.026, stands: 0.13, wide: 0.36, edge }; }
  // (along its wing's end, the long flights)
  if (Math.abs(x) > 0.045 && y < 0.245 && z < 0) { flow.y = 0.02; return { long: 0.056, stands: 0.05, wide: 0.17, edge: edge * 0.8 }; }
  return { long: 0.03, stands: 0.1, wide: 0.4, edge };
};

/** Its tail's feathers. */
function tailOf(c: Coat): Piece[] {
  const pieces: Piece[] = [], sheen = new Color(c.tail), deep = new Color(c.back);
  const feather = (spine: Vec3[], wide: number, faces: Vec3): void => {
    const root = spine[0].clone();
    const tone = (x: number, y: number, z: number, into: Color): Color => into.copy(deep).lerp(sheen, ramp(0.02, 0.11, Math.hypot(x - root.x, y - root.y, z - root.z)));
    for (const geometry of leaf(spine, (t) => wide * Math.sqrt(Math.max(0.02, 1 - t ** 5)) * Math.min(1, 0.45 + t * 1.8), faces, 0.35, tone, tone)) pieces.push({ bone: 'tail', geometry });
  };
  for (const s of [1, -1]) for (let k = 0; k < 5; k++) {
    const up = 1.18 - k * 0.2, long = 0.098 - k * 0.006, out = 0.004 + k * 0.0052, from = v(s * out, 0.262 - k * 0.0065, -0.085);
    const way = v(s * (0.05 + k * 0.05), Math.sin(up), -Math.cos(up)).normalize();
    feather([from, from.clone().addScaledVector(way, long * 0.5), from.clone().addScaledVector(way, long).add(v(0, 0, -0.006))], 0.0185, v(s, 0.12, 0.1));
  }
  return pieces;
}

/** A fowl's comb, wattles, eyes, beak and claws, on the joints of `rig`: its comb and wattles `tall` times a hen's. */
export function features(rig: Rig, tall: number): Piece[] {
  const pieces: Piece[] = [], add = (bone: string, geometry: Geometry): void => { pieces.push({ bone, geometry }); };
  const red = 0xc0261c;
  // (a single comb, five points of it, thin as a blade)
  const comb = shapes.plane(0.047, 0.02 * tall, 40, 6), at = comb.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i) / 0.047 + 0.5, h = at.getY(i) / (0.02 * tall) + 0.5, teeth = 0.55 + 0.45 * Math.abs(Math.sin(u * Math.PI * 5)) ** 0.7, crest = Math.sin(Math.PI * Math.min(1, u * 0.86 + 0.1)) ** 0.6;
    at.setXYZ(i, 0, 0.3955 + h * 0.021 * tall * teeth * crest - Math.max(0, 0.35 - u) * 0.012, 0.128 - (1 - u) * -0.004 - u * 0.047);
  }
  for (const s of [1, -1]) {
    const face = comb.clone(), p = face.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, s * (0.0028 * (1 - clamp01((p.getY(i) - 0.395) / (0.021 * tall)) * 0.75)));
    if (s < 0) { const index = face.index!; for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); } }
    face.computeVertexNormals();
    // (which way a sheet faces is its winding's: turned to face out)
    const n = face.attributes.normal;
    if (n.getX(20) * s < 0) { const index = face.index!; for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); } face.computeVertexNormals(); }
    add('head', tinted(face, (_x, y, _z, into) => into.set(red).multiplyScalar(0.78 + 14 * (y - 0.395))));
    add('head', tinted(shapes.sphere(1, 10, 8).scale(0.0032, 0.0125 * tall ** 0.75, 0.0072 * tall ** 0.4).rotateZ(s * 0.12).translate(s * 0.0062, 0.36 - (tall - 1) * 0.0065, 0.13), red));
    add('head', tinted(shapes.sphere(1, 8, 6).scale(0.0018, 0.0062, 0.0046).translate(s * 0.0172, 0.373, 0.108), 0xe9ddc8));
    pieces.push(...eyeOf(s, EYE, 0xd9822a, 0xb3261d));
  }
  const beak = (y: number, long: number, droop: number, r: number): Geometry =>
    tinted(taperTube([v(0, y, 0.127), v(0, y - droop * 0.25, 0.127 + long * 0.55), v(0, y - droop, 0.127 + long)], (t) => r * (1 - t) ** 0.7 + 0.0006, 8, 8), (_x, _y, z, into) => into.set(0xd9a043).multiplyScalar(1.05 - (z - 0.127) * 7));
  add('head', beak(0.3815, 0.0255, 0.0075, 0.0072));
  add(rig.bone.has('jaw') ? 'jaw' : 'head', beak(0.3745, 0.0185, 0.0015, 0.0052));
  for (const s of [1, -1]) add('head', tinted(shapes.sphere(1, 6, 5).scale(0.001, 0.0011, 0.0022).translate(s * 0.0052, 0.3848, 0.136), 0x4a2c14));
  // (made on a hen's head: set where this one's is)
  const from = AT.get('head')!, to = rig.at.get('head')!;
  for (const { geometry } of pieces) geometry.translate(0, to[1] - from[1], to[2] - from[2]);
  for (const n of ['L', 'R'] as const) for (const [turn, long] of [[0, 0.054], [0.62, 0.045], [-0.62, 0.045], [Math.PI, 0.026]]) {
    const [x, , z] = rig.at.get(`foot${n}`)!, way = v(Math.sin(turn), 0, Math.cos(turn)), from = v(x, 0.0065, z).addScaledVector(way, long);
    add(`foot${n}`, tinted(taperTube([from, from.clone().addScaledVector(way, 0.005).setY(0.0065), from.clone().addScaledVector(way, 0.01).setY(0.0015)], (t) => 0.003 * (1 - t) + 0.0005, 4, 5), 0x6b5236));
  }
  return pieces;
}

/** How a fowl of `rig` is seen from across the green: its body coarse, plain legs, and what's shown of it from there. */
export function* fromAfar(rig: Rig, parts: Part[], box: Box3, tones: Tones, kept: Piece[]): Generator<void, Geometry, undefined> {
  const n = rig.joints.length, { limb: leg } = partsOn(rig), at = rig.at, high = at.get('hockL')![1];
  const body = yield* pelt(parts, box, 0.014, tones, n);
  const legs = yield* pelt(
    (['L', 'R'] as const).map((side) => leg(`hock${side}`, at.get(`hock${side}`)!, at.get(`foot${side}`)!, 0.0085, 0.0085, 0.004)),
    new Box3(v(-0.06, -0.004, -0.055), v(0.06, high + 0.018, 0.03)), 0.0085, (_a, _n, into) => { into.set(SHANK); }, n);
  return whole([{ geometry: body }, { geometry: legs }, ...kept], rig);
}

/** A hen of coat `k` made: as it's seen near by, and from across the green. */
export function* henSkin(k: number): Generator<void, Skin, undefined> {
  const c = COATS[k], tones = coatOf(c), parts = bodyParts(), bits = [...tailOf(c), ...features(RIG, 1)];
  const box = new Box3(v(-0.09, 0.075, -0.135), v(0.09, 0.415, 0.15));
  const body = yield* pelt(parts, box, 0.0062, tones, JOINTS.length);
  const legs = yield* shanks(RIG);
  yield;
  const near = whole([{ geometry: body }, { geometry: legs }, { geometry: fur(body, 2100, 71 + k, laid(c.edge)) }, ...bits], RIG);
  yield;
  const far = yield* fromAfar(RIG, parts, box, tones, bits.filter(({ bone, geometry }) => bone === 'tail' || (bone === 'head' && geometry.attributes.position.count > 700)));
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.23, -0.03), 0.4);
  return { near, far };
}

/** How a kind of fowl is made to go: its joints, how long a round of its steps is (m), the share of one a foot is down,
 *  how high it's lifted (m), its rounds a second; and in a peck how far its trunk tips (rad) and comes down (m), and
 *  where its head gets to (m up and ahead). */
export interface Frame {
  rig: Rig; stride: number; planted: number; lift: number; pace: number;
  peck: { tips: number; drops: number; y: number; z: number };
}
export const HEN: Frame = { rig: RIG, stride: 0.27, planted: 0.6, lift: 0.036, pace: 1.25, peck: { tips: 0.62, drops: 0.02, y: 0.052, z: 0.187 } };
/** Her head's part of each step: held still over the ground till `HELD` of it, then thrown on as the foot she's carrying
 *  comes down, once for each foot. From Kenneth, of one thrown five times a second: "head not moving naturally, not with
 *  each step it takes like a real chicken would do". */
const HELD = 0.58;
/** (a look or a tilt of her head: from one to the next in a blink, then held) */
function jerks(t: number, each: number, of: (k: number) => number): number {
  const k = Math.floor(t * each), share = ramp(0, 0.16, t * each - k);
  return of(k - 1) + (of(k) - of(k - 1)) * share * share * (3 - 2 * share);
}

/** One hen, or a rooster. */
export class Fowl {
  readonly root = new Node();
  readonly pieces: { stride: number };
  protected readonly bones: Bone[];
  protected readonly at: Rig['at'];
  /** how high its trunk is, stood (m) */
  protected readonly high: number;
  private readonly bodies: Bodies;
  readonly steps: Footfalls;
  private was = 0;
  /** her head over the ground: where it's held (m), where it was thrown from, and whether it's on its way */
  readonly eye = { x: 0, z: 0, fromX: 0, fromZ: 0, thrown: false, set: false };
  /** how many times it's been thrown on (a harness's) */
  throws = 0;

  constructor(protected readonly frame: Frame, skin: Skin, material: Material, size: number) {
    const { rig, stride, pace, planted } = frame, AT = this.at = rig.at;
    this.high = AT.get('body')![1];
    this.pieces = { stride: stride * size };
    this.steps = new Footfalls((['L', 'R'] as const).map((n, k) => ({ name: `foot${n}`, at: k * 0.5, x: AT.get(`foot${n}`)![0] * 0.75, z: AT.get(`foot${n}`)![2] })),
      { pace, speed: stride * size * pace, stride: stride * size, planted, out: 0.05 });
    this.bones = rig.joints.map(([name]) => { const bone = new Bone(); bone.name = name; return bone; });
    rig.joints.forEach(([, parent, at], k) => {
      const from = parent ? AT.get(parent)! : [0, 0, 0];
      this.bones[k].position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
      (parent ? this.bones[rig.bone.get(parent)!] : this.root).add(this.bones[k]);
    });
    this.root.updateMatrixWorld(true);
    this.bodies = new Bodies(skin, material, this.root, new Skeleton(this.bones));
    this.root.scale.setScalar(size);
  }

  seenFrom(metres: number): void { this.bodies.seenFrom(metres); }

  protected bone(name: string): Bone { return this.bones[this.frame.rig.bone.get(name)!]; }

  pose(now: Pose): void {
    const dt = Math.min(0.1, Math.max(0, now.t - this.was));
    this.was = now.t;
    const { peck } = this.frame, { air = 0, low = 0, crow = 0 } = now;
    // (off the ground, its feet are set down wherever it lands)
    if (air > 0) this.steps.lift();
    if (now.going) this.steps.step(dt, this.root, now.going);
    const round = now.going ? this.steps.round : now.round;
    const { t, lie, walk, feed } = now, still = (1 - walk) * (1 - lie), beat = round * Math.PI * 2, sway = Math.sin(beat) * walk, breath = Math.sin(t * 3.1);
    // (now and then, stood still, it shakes its feathers up; between pecks it scratches twice with one foot and the other)
    const turn = (t * 0.115) % 1, shakes = ramp(0.86, 0.885, turn) * ramp(0.96, 0.93, turn) * still * (1 - feed);
    const scrape = (t * 0.21) % 1, digs = scrape < 0.2 ? Math.sin(scrape / 0.2 * Math.PI) * still * (now.dig ?? 0) : 0, stroke = (scrape / 0.2 * 2) % 1;
    const shiver = Math.sin(t * 46) * shakes, pitch = feed * peck.tips + digs * 0.16 + lie * 0.04 - shakes * 0.08 + low * 0.2 - air * 0.55 - crow * 0.3;
    const y = this.high - lie * 0.112 - feed * peck.drops - low * 0.022 - digs * 0.012 + (Math.abs(Math.cos(beat)) - 0.6) * 0.006 * walk - 0.011 * walk, z = -0.008 * feed;
    const body = this.bone('body');
    body.position.set(sway * 0.009, y, z);
    body.rotation.set(pitch, sway * 0.05 + shiver * 0.05, -sway * 0.075 + shiver * 0.07);
    body.scale.set(1 + 0.012 * breath + shakes * 0.1, 1 + shakes * 0.05, 1);
    this.bone('tail').rotation.set(-pitch * 0.45 + Math.sin(beat * 2) * 0.05 * walk + 0.02 * breath, shiver * 0.22 + Math.sin(t * 0.9) * 0.03, 0);
    const spread = now.flap ?? 0, wingStroke = Math.sin((now.beat ?? 0) * Math.PI * 2) * spread;
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      this.bone(`wing${n}`).rotation.set(shakes * -0.12 + wingStroke * 0.62, -s * (0.03 * shakes + spread * 1.2),
        s * (shakes * 0.3 + Math.abs(shiver) * 0.16 + lie * 0.05 + wingStroke * 0.42));
    }
    this.head(now, round, { pitch, y, z, sway }, shakes, still);
    this.legs(now, { pitch, y, z, sway }, digs, stroke);
  }

  /** Its head where it's to be in the air, its neck bent to reach it: held still over the ground through most of a step,
   *  then thrown on; down to the earth ahead of it as it pecks. */
  private thrown(now: Pose, round: number): number {
    const u = (round * 2) % 1, reach = this.frame.stride / 2;
    // (held at a stride: it drifts back over its body at the walk's own pace, then on again)
    if (!now.going) { const k = ramp(HELD, 1, u); return (u < HELD ? 0.5 - u / HELD : k - 0.5) * reach * HELD * now.walk; }
    const { eye, root } = this, a = root.rotation.y, size = root.scale.x, { speed } = now.going, off = (): number => ((eye.x - root.position.x) * Math.sin(a) + (eye.z - root.position.z) * Math.cos(a)) / size;
    const goes = !this.steps.resting && u >= HELD;
    if (!eye.set || Math.abs(off()) > this.frame.stride) { eye.x = root.position.x; eye.z = root.position.z; eye.set = true; eye.thrown = false; }
    if (goes && !eye.thrown) { eye.fromX = eye.x; eye.fromZ = eye.z; this.throws++; }
    eye.thrown = goes;
    if (goes || this.steps.resting) {
      // (to where her body will be halfway through the hold; at a run it rides on over her)
      const left = this.steps.resting ? 0 : (1 - u + HELD / 2) / (this.steps.rate(now.going) * 2), k = (u - HELD) / (1 - HELD), share = this.steps.resting ? 0.2 : k * k * (3 - 2 * k);
      const tx = root.position.x + Math.sin(a) * speed * left, tz = root.position.z + Math.cos(a) * speed * left;
      if (this.steps.resting) { eye.x += (tx - eye.x) * share; eye.z += (tz - eye.z) * share; } else { eye.x = eye.fromX + (tx - eye.fromX) * share; eye.z = eye.fromZ + (tz - eye.fromZ) * share; }
    }
    return off() * ramp(1.1, 0.6, speed) * (1 - (now.air ?? 0));
  }

  private head(now: Pose, round: number, body: { pitch: number; y: number; z: number; sway: number }, shakes: number, still: number): void {
    const { walk, feed, lie, t, low = 0, crow = 0, air = 0 } = now, { peck } = this.frame, base = this.at.get('neck')!, nape = this.at.get('nape')!, top = this.at.get('head')!, cos = Math.cos, sin = Math.sin;
    const by = base[1] - this.high, bz = base[2], root = [body.y + by * cos(body.pitch) - bz * sin(body.pitch), body.z + by * sin(body.pitch) + bz * cos(body.pitch)];
    const thrown = this.thrown(now, round);
    // (looking about it turns by jerks)
    const jerk = jerks(t, 1.35, (k) => Math.sin(k * 2.4)) * 0.3 * still * (1 - feed), jaunt = jerks(t, 1.7, (k) => Math.sin(k * 1.7)) * 0.16 * still * (1 - feed);
    const up = top[1] - lie * 0.125 - shakes * 0.03 - 0.043 * walk * (1 - low) - low * 0.1 + crow * 0.02, ahead = top[2] + thrown + low * 0.075 - crow * 0.045 - air * 0.03;
    const wantsY = up + (peck.y - up) * feed, wantsZ = ahead + (peck.z - ahead) * feed;
    const one = Math.hypot(nape[1] - base[1], nape[2] - base[2]), two = Math.hypot(top[1] - nape[1], top[2] - nape[2]);
    const dy = wantsY - root[0], dz = wantsZ - root[1], far = Math.min(one + two - 1e-4, Math.max(0.03, Math.hypot(dy, dz))), way = Math.atan2(dz, dy);
    const first = way + Math.acos(clamp01((one * one + far * far - two * two) / (2 * one * far))), mid = [root[0] + cos(first) * one, root[1] + sin(first) * one];
    const second = Math.atan2(root[1] + sin(way) * far - mid[1], root[0] + cos(way) * far - mid[0]);
    const t1 = first - Math.atan2(nape[2] - base[2], nape[1] - base[1]), t2 = second - Math.atan2(top[2] - nape[2], top[1] - nape[1]);
    const look = (now.look + jerk) * (1 - feed) * (1 - shakes);
    // (its neck leans against its body's roll, so its head stays over the ground as it's held and doesn't waddle with it)
    const leans = body.sway * (0.009 + 0.075 * (root[0] - body.y) + 0.05 * wantsZ) / Math.max(0.05, wantsY - root[0]);
    this.bone('neck').rotation.set(t1 - body.pitch, look * 0.25 - body.sway * 0.05, leans + body.sway * 0.075);
    this.bone('nape').rotation.set(t2 - t1, look * 0.3, 0);
    this.bone('head').rotation.set(feed * 1.02 - crow * 0.5 + low * 0.12 - t2, look * 0.6, jaunt + Math.sin(t * 40) * shakes * 0.5);
    const blink = Math.max(0, 1 - Math.abs(((t * 0.31) % 1) - 0.5) * 40);
    this.bone('lids').rotation.x = Math.min(1, Math.max(blink, shakes, lie * 0.5)) * 1.5;
  }

  /** Each foot put where it's set down, its leg bent to reach it: its hock back. */
  private legs(now: Pose, body: { pitch: number; y: number; z: number; sway: number }, digs: number, stroke: number): void {
    const { walk, lie, air = 0, kick = 0 } = now, { planted: PLANTED, lift: LIFT } = this.frame, cos = Math.cos, sin = Math.sin, foot0 = (now.t * 0.21) % 2 < 1 ? 'L' : 'R';
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const [a, b, c] = [`hip${n}`, `hock${n}`, `foot${n}`].map((name) => this.at.get(name)!), hip = this.bone(`hip${n}`), hock = this.bone(`hock${n}`), foot = this.bone(`foot${n}`);
      const u = (now.round + (s > 0 ? 0 : 0.5)) % 1, reach = this.frame.stride * PLANTED / 2, tread = now.going ? this.steps.feet[s > 0 ? 0 : 1] : null;
      const swing = tread ? tread.swing : u < PLANTED ? 0 : (u - PLANTED) / (1 - PLANTED), full = tread ? tread.full : walk;
      const along = tread ? tread.z * (1 - air) : (u < PLANTED ? reach * (1 - 2 * u / PLANTED) : -reach + 2 * reach * swing * swing * (3 - 2 * swing)) * walk;
      const rolls = swing ? 1 - ramp(0, 0.3, swing) : ramp(0.7, 1, tread ? tread.gone : u / PLANTED);
      const dig = n === foot0 ? digs : 0, high = tread ? tread.high : Math.sin(swing * Math.PI) * walk;
      const wantsY = c[1] + high * LIFT + rolls * 0.013 * full + dig * 0.02 * (1 - stroke) ** 2 + air * 0.03 + kick * 0.09, wantsZ = c[2] + along + dig * (0.045 - 0.1 * stroke) + lie * 0.028 + air * 0.02 + kick * 0.12;
      const dy = a[1] - this.high, dz = a[2], topY = body.y + dy * cos(body.pitch) - dz * sin(body.pitch), topZ = body.z + dy * sin(body.pitch) + dz * cos(body.pitch);
      const one = Math.hypot(b[1] - a[1], b[2] - a[2]), two = Math.hypot(c[1] - b[1], c[2] - b[2]), ty = wantsY - topY, tz = wantsZ - topZ;
      const far = Math.min(one + two - 1e-4, Math.max(Math.abs(one - two) + 1e-4, Math.hypot(ty, tz))), way = Math.atan2(tz, ty);
      const first = way + Math.acos(Math.max(-1, Math.min(1, (one * one + far * far - two * two) / (2 * one * far)))), knee = [topY + cos(first) * one, topZ + sin(first) * one];
      const second = Math.atan2(topZ + sin(way) * far - knee[1], topY + cos(way) * far - knee[0]);
      const t1 = first - Math.atan2(b[2] - a[2], b[1] - a[1]), t2 = second - Math.atan2(c[2] - b[2], c[1] - b[1]);
      // (its trunk's sway taken out of the leg, so the foot stays under it)
      hip.rotation.set(t1 - body.pitch, -body.sway * 0.05, body.sway * (0.075 - 0.009 / 0.2));
      hock.rotation.x = t2 - t1;
      foot.rotation.x = -t2 + high * 0.95 + rolls * 0.32 * full + dig * (0.5 - stroke * 0.3) + air * 0.35 - kick * 0.9;
      if (tread || walk > 0.01) this.onto(hip, foot, c[0] * 0.75 + (tread?.x ?? 0) * (1 - air), wantsY, wantsZ);
    }
  }

  /** The leg from `top` swung so its foot is at (x, y, z) of the hen's frame, whatever its trunk does over it. */
  private onto(top: Bone, foot: Bone, x: number, y: number, z: number): void {
    this.root.updateMatrixWorld(true);
    const from = this.root.worldToLocal(top.getWorldPosition(v(0, 0, 0))), is = this.root.worldToLocal(foot.getWorldPosition(v(0, 0, 0)));
    const turn = new Quat().setFromUnitVectors(is.sub(from).normalize(), v(x, y, z).sub(from).normalize());
    const trunk = this.root.getWorldQuaternion(new Quat()).invert().multiply(top.parent!.getWorldQuaternion(new Quat()));
    top.quaternion.premultiply(trunk.clone().invert().multiply(turn).multiply(trunk));
  }
}
