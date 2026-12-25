// The donkey's shape (models/donkey.ts moves it): its joints as it stands, its body run together out of soft shapes
// (sdf.ts) and meshed whole, its hide coloured in its vertices, and each vertex told which joints it follows. One skin
// over every joint, so a knee bends and a neck reaches down with no seam. Its hair (mane, forelock, tail, the fluff of
// its ears and belly) is laid as blades over it, following the same joints.
// From Kenneth: "Lets do donkey", with a picture: near black, a pale nose, pale rings round its eyes, a pale belly.
import { Attribute, Box3, Color, floats, Geometry, Vec3 } from '../../engine/api/index.ts';
import { clamp, mulberry } from '../../util';
import { ellipsoid, fieldOf, IDENTITY, type Part, type Shape } from './sdf';
import type { Field } from './surfaceNets';
import { surfaceNetsSteps } from './surfaceNets';

export type At = readonly [number, number, number];

/** Its joints, in the order its skin numbers them. A leg's four: its top bone, its lower one, its cannon, its hoof. */
export const JOINTS = [
  'body', 'neck', 'nape', 'head', 'jaw', 'lidL', 'lidR', 'earL', 'earR', 'tail', 'tailMid', 'tailTip',
  ...['foreL', 'foreR', 'hindL', 'hindR'].flatMap((leg) => ['Top', 'Low', 'Cannon', 'Hoof'].map((bone) => leg + bone)),
] as const;
export const joint = (name: string): number => JOINTS.indexOf(name);
/** the first of each leg's four joints: fore left, fore right, hind left, hind right (left is +x, as it faces +z) */
export const LEG_AT = ['foreL', 'foreR', 'hindL', 'hindR'].map((leg) => joint(`${leg}Top`));

/** Each leg's points on its left side as it stands: its top joint, its elbow or stifle, its knee or hock, its fetlock,
 *  and its hoof's middle on the ground. */
export const FORE: readonly At[] = [[0.125, 0.9, 0.3], [0.13, 0.64, 0.27], [0.118, 0.385, 0.312], [0.116, 0.14, 0.3], [0.116, 0, 0.345]];
export const HIND: readonly At[] = [[0.11, 0.86, -0.38], [0.14, 0.635, -0.27], [0.118, 0.425, -0.505], [0.116, 0.145, -0.475], [0.116, 0, -0.43]];
/** its neck's foot, its nape and its poll (where its head turns), its tail's three joints */
export const NECK: readonly At[] = [[0, 0.93, 0.36], [0, 1.11, 0.545], [0, 1.275, 0.675]];
export const TAIL: readonly At[] = [[0, 0.985, -0.575], [0, 0.8, -0.665], [0, 0.6, -0.685], [0, 0.36, -0.68]];
/** which way its face runs as it stands (from its poll to its nose), and how long it is (m) */
const FACE = new Vec3(0, -0.81, 0.586).normalize(), UNDER = new Vec3(0, -FACE.z, FACE.y);
export const FACE_LONG = 0.39;
/** its head's scale over the numbers it's drawn in: a donkey's is long for it */
const HEAD = 1.12;
/** a point of its head: `x` to its left, `along` its face from the poll, `under` its brow's line (m) */
export const onHead = (x: number, along: number, under: number): At =>
  [x * HEAD, NECK[2][1] + (FACE.y * along + UNDER.y * under) * HEAD, NECK[2][2] + (FACE.z * along + UNDER.z * under) * HEAD];
/** its eyes (left), its ears' roots, the way they stand and how long they are (m) */
export const EYE = { at: onHead(0.0752, 0.112, 0.012) as At, r: 0.0295 };
export const EAR = { at: onHead(0.052, -0.03, 0.006) as At, to: [0.34, 0.93, 0.02] as At, long: 0.265 };
/** where its jaw turns */
/** the line of its mouth, from its corner (left) round to its middle */
const MOUTH: readonly At[] = [onHead(0.047, 0.262, 0.069), onHead(0.041, 0.308, 0.0735), onHead(0, 0.337, 0.0745)];
export const JAW: At = onHead(0, 0.05, 0.085);

/** A limb's length from `a` to `b`, `ra` round at its one end and `rb` at the other, `wide` of its depth across. */
function taper(a: At, b: At, ra: number, rb: number, wide = 1): Shape {
  const abx = (b[0] - a[0]) / wide, aby = b[1] - a[1], abz = b[2] - a[2], l2 = Math.max(1e-9, abx * abx + aby * aby + abz * abz);
  const least = Math.min(1, wide);
  return {
    distance: (x, y, z) => {
      const dx = (x - a[0]) / wide, dy = y - a[1], dz = z - a[2];
      const t = clamp((dx * abx + dy * aby + dz * abz) / l2, 0, 1);
      const ex = dx - abx * t, ey = dy - aby * t, ez = dz - abz * t;
      return (Math.sqrt(ex * ex + ey * ey + ez * ez) - (ra + (rb - ra) * t)) * least;
    },
    centre: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    radius: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + Math.max(ra, rb) * Math.max(1, wide),
  };
}
const egg = (at: At, x: number, y: number, z: number): Shape => ellipsoid(at[0], at[1], at[2], x, y, z);
const across = (p: At): At => [-p[0], p[1], p[2]];

interface Said { bone: string; part: Part }
/** Its body's shapes, each with the joint its skin follows. */
function shapes(): Said[] {
  const said: Said[] = [];
  const lay = (bone: string, shape: Shape, blend: number, cut = false): void => {
    said.push({ bone, part: { shape, frame: IDENTITY, blend, cut, bones: [] } });
  };
  /** the same on both sides, the bone's `L` and `R` its own */
  const both = (bone: string, make: (side: (p: At) => At) => Shape, blend: number, cut = false): void => {
    lay(bone, make((p) => p), blend, cut);
    lay(bone.replace(/L(?=Top|Low|Cannon|Hoof|$)/, 'R'), make(across), blend, cut);
  };
  // the trunk: a deep barrel, a narrow chest, sloping quarters, bony withers
  lay('body', ellipsoid(0, 0.8, -0.04, 0.238, 0.245, 0.4), 0.12);
  lay('body', ellipsoid(0, 0.715, -0.03, 0.2, 0.185, 0.35), 0.12);
  lay('body', ellipsoid(0, 0.815, 0.27, 0.175, 0.225, 0.2), 0.12);
  lay('body', ellipsoid(0, 0.72, 0.37, 0.11, 0.13, 0.11), 0.08);
  lay('body', ellipsoid(0, 0.862, -0.37, 0.205, 0.19, 0.225), 0.12);
  lay('body', taper([0, 1.0, 0.24], [0, 1.005, 0.02], 0.055, 0.04, 0.8), 0.1);
  lay('body', taper([0, 0.99, 0.0], [0, 1.0, -0.36], 0.06, 0.07, 1.2), 0.1);
  // its shoulders and thighs, the muscle a leg swings with
  both('foreLTop', (m) => taper(m([0.115, 0.95, 0.22]), m([0.135, 0.74, 0.35]), 0.082, 0.08, 0.7), 0.07);
  both('foreLTop', (m) => taper(m([0.137, 0.75, 0.33]), m([0.132, 0.62, 0.265]), 0.078, 0.06, 0.82), 0.06);
  both('hindLTop', (m) => taper(m([0.115, 0.86, -0.36]), m([0.135, 0.66, -0.29]), 0.13, 0.092, 0.66), 0.09);
  both('hindLTop', (m) => taper(m([0.095, 0.84, -0.49]), m([0.12, 0.6, -0.42]), 0.1, 0.075, 0.72), 0.08);
  // a fore leg: forearm, flat knee, cannon with its tendon behind, fetlock, sloping pastern
  const [, elbow, knee, fetlock, sole] = FORE;
  both('foreLLow', (m) => taper(m(elbow), m([knee[0], knee[1] + 0.05, knee[2] - 0.004]), 0.069, 0.042, 0.86), 0.05);
  both('foreLLow', (m) => egg(m([elbow[0] + 0.008, 0.56, 0.297]), 0.049, 0.095, 0.052), 0.04);
  both('foreLLow', (m) => egg(m([knee[0], knee[1] + 0.012, knee[2] + 0.004]), 0.042, 0.05, 0.045), 0.025);
  both('foreLCannon', (m) => taper(m(knee), m(fetlock), 0.035, 0.0295, 0.94), 0.022);
  both('foreLCannon', (m) => taper(m([knee[0], knee[1] - 0.02, knee[2] - 0.026]), m([fetlock[0], fetlock[1] + 0.02, fetlock[2] - 0.02]), 0.018, 0.016), 0.014);
  both('foreLCannon', (m) => egg(m(fetlock), 0.036, 0.035, 0.039), 0.018);
  both('foreLHoof', (m) => taper(m([fetlock[0], fetlock[1] - 0.012, fetlock[2] + 0.004]), m([sole[0], 0.066, sole[2] - 0.012]), 0.031, 0.038), 0.018);
  // a hind leg: gaskin, hock with its point, cannon, fetlock, pastern
  const [, stifle, hock, ankle, heel] = HIND;
  both('hindLLow', (m) => taper(m([stifle[0], stifle[1], stifle[2] - 0.012]), m([hock[0], hock[1] + 0.04, hock[2] + 0.032]), 0.083, 0.041, 0.74), 0.06);
  both('hindLLow', (m) => taper(m([0.122, 0.6, -0.43]), m([hock[0], hock[1] + 0.045, hock[2] - 0.028]), 0.05, 0.017, 0.7), 0.045);
  both('hindLCannon', (m) => egg(m([hock[0], hock[1] - 0.002, hock[2] + 0.006]), 0.039, 0.056, 0.047), 0.028);
  both('hindLCannon', (m) => egg(m([hock[0], hock[1] + 0.046, hock[2] - 0.034]), 0.018, 0.026, 0.019), 0.022);
  both('hindLCannon', (m) => taper(m(hock), m(ankle), 0.038, 0.03, 0.9), 0.022);
  both('hindLCannon', (m) => taper(m([hock[0], hock[1] - 0.03, hock[2] - 0.028]), m([ankle[0], ankle[1] + 0.02, ankle[2] - 0.022]), 0.018, 0.016), 0.014);
  both('hindLCannon', (m) => egg(m(ankle), 0.036, 0.035, 0.039), 0.018);
  both('hindLHoof', (m) => taper(m([ankle[0], ankle[1] - 0.012, ankle[2] + 0.004]), m([heel[0], 0.066, heel[2] - 0.012]), 0.031, 0.038), 0.018);
  // its neck, deep and flat-sided, its crest thick under the mane, its windpipe's line beneath
  lay('neck', taper([0, 0.875, 0.28], [0, 1.075, 0.5], 0.195, 0.142, 0.7), 0.09);
  lay('nape', taper([0, 1.075, 0.5], [0, 1.225, 0.625], 0.143, 0.112, 0.72), 0.06);
  lay('neck', taper([0, 1.03, 0.24], [0, 1.18, 0.45], 0.05, 0.045, 0.8), 0.06);
  lay('nape', taper([0, 1.18, 0.45], [0, 1.318, 0.61], 0.045, 0.04, 0.8), 0.05);
  // its head: a broad brow, a straight face narrowing all the way to a round soft nose, a deep round jaw, a small chin
  const limb = (a: At, b: At, ra: number, rb: number, wide = 1): Shape => taper(a, b, ra * HEAD, rb * HEAD, wide);
  const lump = (at: At, x: number, y: number, z: number): Shape => egg(at, x * HEAD, y * HEAD, z * HEAD);
  lay('head', limb(onHead(0, 0.015, 0.022), onHead(0, 0.12, 0.02), 0.08, 0.079, 1.02), 0.05);
  lay('head', limb(onHead(0, 0.11, 0.022), onHead(0, 0.24, 0.024), 0.071, 0.0535, 0.94), 0.05);
  lay('head', limb(onHead(0, 0.23, 0.024), onHead(0, 0.3, 0.027), 0.054, 0.0465, 0.95), 0.03);
  both('head', (m) => lump(m(onHead(0.029, 0.313, 0.012)), 0.0205, 0.026, 0.026), 0.032);
  lay('head', lump(onHead(0, 0.316, 0.05), 0.034, 0.0255, 0.024), 0.022);
  both('head', (m) => lump(m(onHead(0.042, 0.072, 0.092)), 0.037, 0.083, 0.083), 0.045);
  both('head', (m) => limb(m(onHead(0.07, 0.13, 0.036)), m(onHead(0.05, 0.225, 0.036)), 0.018, 0.012), 0.035);
  both('head', (m) => lump(m(onHead(0.064, 0.094, -0.016)), 0.026, 0.034, 0.03), 0.03);
  lay('jaw', limb(onHead(0, 0.1, 0.115), onHead(0, 0.262, 0.084), 0.046, 0.032, 1.08), 0.035);
  lay('jaw', lump(onHead(0, 0.293, 0.09), 0.029, 0.026, 0.0225), 0.02);
  // what's cut: its nostrils, long and slanting at the sides of its nose, and the line of its mouth
  both('head', (m) => limb(m(onHead(0.031, 0.35, 0.002)), m(onHead(0.053, 0.327, 0.021)), 0.0145, 0.0095), 0.01, true);
  both('head', (m) => limb(m(MOUTH[0]), m(MOUTH[1]), 0.0015, 0.0026), 0.01, true);
  both('head', (m) => limb(m(MOUTH[1]), m(MOUTH[2]), 0.0026, 0.003), 0.01, true);
  // the tail's dock
  lay('tail', taper([0, 0.965, -0.535], TAIL[1], 0.036, 0.024), 0.035);
  lay('tailMid', taper(TAIL[1], TAIL[2], 0.024, 0.017), 0.015);
  lay('tailTip', taper(TAIL[2], TAIL[3], 0.017, 0.008), 0.012);
  return said;
}

/** how softly a joint's say fades into its neighbour's (m): over its trunk's big muscles, and down its legs and face */
const SAY = { body: 0.034, limb: 0.013 };

/** The donkey's body to ask of: how far a point is from its hide, and which joints the hide there follows. */
export class DonkeyForm {
  readonly field: Field;
  /** its head alone, for what's worn on it */
  readonly head: Field;
  private readonly says: { bone: number; field: Field }[];

  constructor() {
    const all = shapes();
    this.field = fieldOf(all.map(({ part }) => part));
    this.head = fieldOf(all.filter(({ bone, part }) => (bone === 'head' || bone === 'jaw') && !part.cut).map(({ part }) => part));
    const by = new Map<string, Part[]>();
    for (const { bone, part } of all) if (!part.cut) by.set(bone, [...(by.get(bone) ?? []), part]);
    this.says = [...by].map(([bone, parts]) => ({ bone: joint(bone), field: fieldOf(parts) }));
  }

  /** the joints the hide at (x, y, z) follows, the four that say most: into `bones` and `shares` from `k` */
  follows(x: number, y: number, z: number, bones: Float32Array, shares: Float32Array, k: number): void {
    const soft = y > 0.6 && z < 0.52 ? SAY.body : y > 0.45 && z < 0.6 ? 0.022 : SAY.limb;
    let least = Infinity;
    const far = this.says.map(({ bone, field }) => {
      // (a leg's muscle holds to its own side, and the skin over the ribs to the trunk)
      const off = field(x, y, z) + ((JOINTS[bone].includes('LTop') && x < 0.02) || (JOINTS[bone].includes('RTop') && x > -0.02) ? 0.2 : 0);
      least = Math.min(least, off);
      return { bone, off };
    });
    const four = far.map(({ bone, off }) => ({ bone, w: Math.exp(-(off - least) / soft) })).sort((a, b) => b.w - a.w).slice(0, 4);
    const sum = four.reduce((all, { w }) => all + w, 0);
    four.forEach(({ bone, w }, i) => { bones[k + i] = bone; shares[k + i] = w / sum; });
  }

  /** The hide's place from `from` out along `way` (a unit), no further than `far`: where a strap lies. */
  out(from: Vec3, way: Vec3, far = 0.6, field = this.field): Vec3 {
    let lo = 0, hi = far;
    for (let i = 0; i < 22; i++) {
      const mid = (lo + hi) / 2;
      if (field(from.x + way.x * mid, from.y + way.y * mid, from.z + way.z * mid) < 0) lo = mid; else hi = mid;
    }
    return from.clone().addScaledVector(way, lo);
  }

  /** The way out of the hide at `at`. */
  normal(at: Vec3, field = this.field): Vec3 {
    const h = 0.004, { x, y, z } = at;
    return new Vec3(field(x + h, y, z) - field(x - h, y, z), field(x, y + h, z) - field(x, y - h, z), field(x, y, z + h) - field(x, y, z - h)).normalize();
  }
}

/** A cheap wander of value over space (0 to 1), for a coat's patches. */
function drift(x: number, y: number, z: number): number {
  return 0.5 + 0.25 * Math.sin(x * 1.7 + 2.1 * Math.sin(y * 1.3 + z)) + 0.25 * Math.sin(z * 2.3 + 1.7 * Math.sin(x * 1.1 - y * 1.9));
}
const rise = (from: number, to: number, at: number): number => { const t = clamp((at - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };

const COAT = new Color(0x211916), WARM = new Color(0x3a2b23), DARK = new Color(0x120e0d), PALE = new Color(0xa3947f), GREY = new Color(0x6f6763), RUST = new Color(0x4a2f24), MEAL = new Color(0xa59d95);
const NOSE = new Color(0x2e2725), RING = new Color(0x8b7562);
/** The coat's colour at a point of it, its hide facing `n`. */
export function coat(at: Vec3, n: Vec3, into: Color): Color {
  const { x, y, z } = at, side = Math.abs(x);
  into.copy(COAT).lerp(WARM, 0.7 * rise(0.42, 0.95, drift(x * 5, y * 6, z * 4)) * rise(0.35, 0.75, y));
  // darker down its legs, along its spine, and across its withers (a donkey's cross)
  into.lerp(DARK, 0.75 * (1 - rise(0.3, 0.56, y)));
  into.lerp(DARK, 0.6 * (1 - rise(0.015, 0.035, side)) * rise(0.9, 0.97, y) * (z < 0.5 ? 1 : 0));
  into.lerp(DARK, 0.5 * (1 - rise(0.012, 0.03, Math.abs(z - 0.19 - (1 - y) * 0.25))) * rise(0.78, 0.86, y));
  // its belly, the insides of its legs, and its throat pale
  if (z < 0.42) {
    into.lerp(PALE, 0.94 * rise(0.25, 0.8, -n.y - 0.1 * drift(x * 30, y * 30, z * 22)) * (1 - rise(0.62, 0.74, y)) * rise(0.42, 0.52, y));
    into.lerp(PALE, 0.85 * rise(0.3, 0.8, -n.x * Math.sign(x)) * rise(0.4, 0.52, y) * (1 - rise(0.62, 0.72, y)));
  }
  // its face: the muzzle grey-white with a dusk line round it, dark nostrils and lips, rings round its eyes
  if (y > 0.85 && z > 0.62) {
    const dy = (y - NECK[2][1]) / HEAD, dz = (z - NECK[2][2]) / HEAD, along = dy * FACE.y + dz * FACE.z, under = dy * UNDER.y + dz * UNDER.z, cheek = side / HEAD;
    const ragged = drift(x * 60, y * 50, z * 50) - 0.5, low = along + 0.03 * ragged + under * 0.12;
    into.lerp(RUST, 0.55 * rise(0.18, 0.235, low));
    into.lerp(MEAL, 0.94 * rise(0.222, 0.268, low));
    into.lerp(GREY, 0.8 * rise(0.285, 0.33, along + under * 0.25 + 0.012 * ragged));
    // (the nose's own dark skin: round each nostril, between them, and along its lips)
    const nostril = Math.hypot((cheek - 0.043) * 0.8, (along - 0.337) * 0.8, (under - 0.012) * 0.7);
    into.lerp(NOSE, 0.8 * (1 - rise(0.017, 0.038, nostril)));
    into.lerp(DARK, 0.97 * (1 - rise(0.0135, 0.0195, nostril)));
    into.lerp(NOSE, 0.7 * (1 - rise(0.004, 0.02, Math.abs(under - 0.074))) * rise(0.262, 0.31, along));
    // (a soft pale ring round each eye, most of it below, its lids' edges dark)
    const ex = along - 0.112, ey = under - 0.014, eye = Math.hypot(ex * 0.72, ey * (ey > 0 ? 0.72 : 1.25)) + (cheek < 0.045 ? 1 : 0);
    into.lerp(RING, 0.62 * (1 - rise(0.023, 0.038, eye)) * (0.35 + 0.65 * rise(-0.012, 0.012, ey)));
    into.lerp(DARK, 0.9 * (1 - rise(0.019, 0.0245, eye)));
  }
  const lay = drift(x * 90, y * 34, z * 90) - 0.5, broad = drift(x * 14, y * 14, z * 11) - 0.5;
  return into.multiplyScalar(1 + 0.2 * lay + 0.26 * broad);
}

/** Where its hide is meshed finer, by axis: from, to, and how much finer (its nose and lips, small beside its trunk). */
const FINER = [[-0.075, 0.075, 1.7], [0.87, 1.1, 1.9], [0.74, 0.95, 1.9]] as const;
/** a place along `axis` of the stretched space its grid is even in, and back; and how stretched it is there */
const stretched = (axis: 0 | 1 | 2, v: number): number => { const [from, to, by] = FINER[axis]; return v + (by - 1) * (clamp(v, from, to) - from); };
const drawnIn = (axis: 0 | 1 | 2, v: number): number => { const [from, to, by] = FINER[axis], end = from + (to - from) * by; return v <= from ? v : v < end ? from + (v - from) / by : v - (to - from) * (by - 1); };
const stretch = (axis: 0 | 1 | 2, v: number): number => { const [from, to, by] = FINER[axis]; return v > from && v < to ? by : 1; };
/** `field` asked in that space */
function evened(field: Field): Field {
  const out: Field = (x, y, z) => field(drawnIn(0, x), drawnIn(1, y), drawnIn(2, z));
  if (field.within) out.within = (x, y, z, r) => evened(field.within!(drawnIn(0, x), drawnIn(1, y), drawnIn(2, z), r));
  return out;
}

/** Its hide, meshed whole on a grid of `cell` (m, finer at its nose): places, ways out, colours, and the joints each point follows. */
export function* hideSteps(form: DonkeyForm, cell: number): Generator<void, Geometry, undefined> {
  const box = new Box3(new Vec3(-0.3, 0.045, -0.76), new Vec3(stretched(0, 0.3), stretched(1, 1.45), stretched(2, 1.06)));
  const net = yield* surfaceNetsSteps(evened(form.field), box, cell), n = net.positions.length / 3;
  const bones = new Float32Array(n * 4), shares = new Float32Array(n * 4), colours = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  const at = new Vec3(), out = new Vec3(), c = new Color();
  for (let i = 0; i < n; i++) {
    if (i % 600 === 599) yield;
    at.fromArray(net.positions, i * 3);
    at.set(drawnIn(0, at.x), drawnIn(1, at.y), drawnIn(2, at.z)).toArray(net.positions, i * 3);
    out.fromArray(net.normals, i * 3);
    out.set(out.x * stretch(0, at.x), out.y * stretch(1, at.y), out.z * stretch(2, at.z)).normalize().toArray(net.normals, i * 3);
    form.follows(at.x, at.y, at.z, bones, shares, i * 4);
    coat(at, out, c).toArray(colours, i * 3);
    uv[i * 2] = (at.x + at.z) * 3;
    uv[i * 2 + 1] = at.y * 3;
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(net.positions, 3));
  g.setAttribute('normal', new Attribute(net.normals, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('color', floats(colours, 3));
  g.setAttribute('skinIndex', floats(bones, 4));
  g.setAttribute('skinWeight', floats(shares, 4));
  g.setIndex(new Attribute(net.index, 1));
  return g;
}

/** What's laid over the hide (hair, ears, hooves, harness), gathered into one skinned geometry. */
export class Laid {
  private readonly at: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly bones: number[] = [];
  private readonly shares: number[] = [];
  readonly index: number[] = [];
  constructor(private readonly form: DonkeyForm) {}

  get count(): number { return this.at.length / 3; }

  /** A point in: following joint `on`, or, with none, the joints the hide by `by` follows. */
  point(p: Vec3, n: Vec3, c: Color, on: number | null, by = p): number {
    this.at.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.colours.push(c.r, c.g, c.b);
    if (on !== null) { this.bones.push(on, 0, 0, 0); this.shares.push(1, 0, 0, 0); } else {
      const b = new Float32Array(4), s = new Float32Array(4);
      this.form.follows(by.x, by.y, by.z, b, s, 0);
      this.bones.push(...b);
      this.shares.push(...s);
    }
    return this.count - 1;
  }

  /** A blade of hair from `root` along `way`, `long`, `wide` at its foot, falling toward `falls`, its colour `c`'s from
   *  dark at its foot (`foot` of it); lit as the hide it lies on (`lit`). */
  blade(root: Vec3, way: Vec3, long: number, wide: number, falls: Vec3, lit: Vec3, c: Color, on: number | null, foot = 0.72): void {
    const over = way.clone().cross(lit).normalize().multiplyScalar(wide / 2), tone = new Color(), steps = 3;
    let last: [number, number] | null = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, p = root.clone().addScaledVector(way, long * t).addScaledVector(falls, long * t * t);
      tone.copy(c).multiplyScalar(foot + (1.17 - foot) * t);
      const k = 1 - t ** 1.6;
      const row: [number, number] = [this.point(p.clone().addScaledVector(over, k), lit, tone, on, root), this.point(p.clone().addScaledVector(over, -k), lit, tone, on, root)];
      if (last) this.index.push(last[0], last[1], row[1], last[0], row[1], row[0]);
      last = row;
    }
  }

  /** Rows of points skinned over, each following what `on` says of its row; `shut` joins each row's ends. */
  sheet(rows: readonly (readonly Vec3[])[], tint: (row: number, i: number) => Color, on: (row: number) => number | null, shut = false, by?: (row: number, i: number) => Vec3): void {
    const n = rows[0].length, base = this.count, flat = new Geometry(), index: number[] = [], span = shut ? n : n - 1;
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < span; i++) {
      const a = j * n + i, b = j * n + (i + 1) % n;
      index.push(a, b, a + n, b, b + n, a + n);
    }
    flat.setAttribute('position', floats(rows.flatMap((row) => row.flatMap((p) => [p.x, p.y, p.z])), 3));
    flat.setIndex(index);
    flat.computeVertexNormals();
    const out = new Vec3();
    rows.forEach((row, j) => row.forEach((p, i) => { this.point(p, out.fromBufferAttribute(flat.attributes.normal, j * n + i).clone(), tint(j, i), on(j), by?.(j, i)); }));
    for (const i of index) this.index.push(base + i);
  }

  geometry(): Geometry {
    const g = new Geometry(), uv = new Float32Array(this.count * 2);
    for (let i = 0; i < this.count; i++) { uv[i * 2] = (this.at[i * 3] + this.at[i * 3 + 2]) * 3; uv[i * 2 + 1] = this.at[i * 3 + 1] * 3; }
    g.setAttribute('position', floats(this.at, 3));
    g.setAttribute('normal', floats(this.normals, 3));
    g.setAttribute('uv', floats(uv, 2));
    g.setAttribute('color', floats(this.colours, 3));
    g.setAttribute('skinIndex', floats(this.bones, 4));
    g.setAttribute('skinWeight', floats(this.shares, 4));
    g.setIndex(this.index);
    return g;
  }
}

/** An ear: a long cupped leaf, its edges rolled in, its back the coat's dark and its hollow pale. */
function ear(laid: Laid, hair: Laid, s: 1 | -1, rng: () => number): void {
  const on = joint(s > 0 ? 'earL' : 'earR'), up = new Vec3(EAR.to[0] * s, EAR.to[1], EAR.to[2]).normalize();
  // (it opens forward and a little out)
  const fore = new Vec3(0.34 * s, 0, 1).addScaledVector(up, -up.z).normalize(), over = up.clone().cross(fore).normalize(), root = new Vec3(EAR.at[0] * s, EAR.at[1] - 0.035, EAR.at[2]);
  const steps = 12, around = 11, c = new Color(), tint = new Color();
  const skin = (inset: number): Vec3[][] => {
    const rows: Vec3[][] = [];
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, wide = (0.027 + 0.024 * Math.sin(Math.PI * Math.min(1, t * 1.12 + 0.12)) ** 0.9) * (t > 0.72 ? Math.sqrt(Math.max(0.0004, 1 - ((t - 0.72) / 0.285) ** 2)) : 1) - inset;
      const open = 0.62 + 1.15 * rise(0.0, 0.4, t) - 0.35 * rise(0.6, 1, t), row: Vec3[] = [];
      for (let i = 0; i <= around; i++) {
        const a = (i / around * 2 - 1) * (Math.PI - open * 0.8);
        row.push(root.clone().addScaledVector(up, t * EAR.long).addScaledVector(over, Math.sin(a) * Math.max(0.0015, wide)).addScaledVector(fore, -Math.cos(a) * Math.max(0.001, wide) * 0.9 + 0.012 * Math.sin(t * 2.6)));
      }
      rows.push(row);
    }
    return rows;
  };
  const outside = skin(0), inside = skin(0.0045);
  const back = (j: number): Color => tint.copy(COAT).lerp(WARM, 0.7 - 0.4 * j / steps).lerp(DARK, rise(0.55, 0.95, j / steps)).clone();
  const hollow = (j: number, i: number): Color => c.copy(PALE).lerp(COAT, 0.25 + 0.75 * Math.max(rise(0.72, 1, j / steps), Math.abs(i / around * 2 - 1) ** 6)).multiplyScalar(0.62 + 0.3 * (j / steps)).clone();
  const wound = s > 0;
  laid.sheet(outside.map((r) => (wound ? r : r.slice().reverse())), (j) => back(j), () => on);
  laid.sheet(inside.map((r) => (wound ? r.slice().reverse() : r)), hollow, () => on);
  // the rolled edge between them
  for (const edge of [0, around]) {
    const strip = outside.map((r, j) => (edge ? [r[edge], inside[j][edge]] : [inside[j][edge], r[edge]]));
    laid.sheet(strip.map((r) => (wound ? r : r.slice().reverse())), (j) => back(j), () => on);
  }
  // its fluff: pale from the hollow, dark along the edges and the tip
  for (let k = 0; k < 150; k++) {
    const t = 0.02 + rng() * 0.62, j = Math.floor(t * steps), i = 1 + Math.floor(rng() * (around - 1)), p = inside[j][i];
    const to = up.clone().addScaledVector(fore, 0.16 + rng() * 0.2).addScaledVector(over, (rng() - 0.5) * 0.35).normalize();
    hair.blade(p, to, 0.03 + rng() * 0.035, 0.004, fore.clone().multiplyScalar(0.12), fore, c.copy(PALE).lerp(GREY, rng() * 0.6).multiplyScalar(0.88), on);
  }
  for (let k = 0; k < 90; k++) {
    const t = 0.15 + rng() * 0.85, j = Math.min(steps, Math.round(t * steps)), i = k % 2 ? 0 : around, p = outside[j][i];
    const to = up.clone().addScaledVector(over, (i ? 1 : -1) * 0.22).addScaledVector(fore, rng() * 0.35).normalize();
    hair.blade(p, to, 0.016 + rng() * 0.014, 0.0035, up.clone().multiplyScalar(0.1), fore, c.copy(COAT).lerp(WARM, rng() * 0.6), on);
  }
}

/** Its eyelids, each a shell over the ball (the upper on a joint of its own, to blink), their rims dark, with lashes. */
function lids(laid: Laid, hair: Laid, s: 1 | -1, rng: () => number): void {
  const at = new Vec3(EYE.at[0] * s, EYE.at[1], EYE.at[2]), out = new Vec3(s, 0, 0.12).normalize(), up = UNDER.clone().negate().add(new Vec3(0, 0, -0.12)), along = up.clone().cross(out).normalize();
  up.copy(out).cross(along).normalize();
  // (its corners' line slants less than its face does: the front one the lower)
  { const a = along.clone(), slant = 0.42 * s; along.multiplyScalar(Math.cos(slant)).addScaledVector(up, -Math.sin(slant)); up.multiplyScalar(Math.cos(slant)).addScaledVector(a, Math.sin(slant)); }
  const tone = new Color(), around = 28, down = 8;
  for (const upper of [true, false]) {
    const rows: Vec3[][] = [];
    for (let j = 0; j <= down; j++) {
      const row: Vec3[] = [];
      for (let i = 0; i <= around; i++) {
        const u = i / around * 2 - 1, a = u * 1.75, rim = (upper ? 0.72 : -0.5) * Math.max(0, Math.cos(u * 1.56)) ** 0.75 - 0.1 * u;
        const b = rim + ((upper ? 1.7 : -1.6) - rim) * Math.max(0, (j - 1) / (down - 1)), r = EYE.r + (j === 0 ? -0.0006 : j === 1 ? 0.0026 : 0.0018 + 0.0008 * Math.sin(j));
        row.push(at.clone().addScaledVector(out, Math.cos(b) * Math.cos(a) * r).addScaledVector(along, Math.cos(b) * Math.sin(a) * r).addScaledVector(up, Math.sin(b) * r));
      }
      rows.push((upper === (s > 0)) ? row : row.reverse());
    }
    const on = joint(upper ? (s > 0 ? 'lidL' : 'lidR') : 'head');
    laid.sheet(rows, (j) => tone.copy(j < 2 ? DARK : upper ? WARM : RING).lerp(COAT, j < 2 ? 0.15 : upper ? 0.35 : clamp(0.25 + j * 0.1, 0, 0.8)).clone(), () => on);
    if (upper) for (let k = 0; k < 30; k++) {
      const q = 5 + Math.floor(((k + rng() * 0.6) / 30) * (around - 9)), p = rows[1][q], from = p.clone().sub(at).normalize();
      hair.blade(p, from.clone().addScaledVector(up, -0.15).addScaledVector(along, (q / around - 0.5) * 0.7 + (rng() - 0.5) * 0.12).normalize(), 0.013 + rng() * 0.004, 0.0013, up.clone().multiplyScalar(0.55), from, tone.copy(DARK), on);
    }
  }
}

/** A hoof: a sloping horn cup, ringed, its band at the coronet and its sole flat on the ground. */
function hoof(laid: Laid, leg: number, foot: At, s: 1 | -1): void {
  const on = LEG_AT[leg] + 3, around = 20, c = new Color(), rows: Vec3[][] = [];
  const ring = (y: number, r: number, forward: number, deep = 1.12): void => {
    const row: Vec3[] = [];
    for (let i = 0; i < around; i++) {
      const a = i / around * Math.PI * 2, back = Math.max(0, -Math.cos(a));
      row.push(new Vec3(foot[0] * s + Math.sin(a) * r, y + 0.006 * back, foot[2] + forward + Math.cos(a) * r * deep * (1 - 0.16 * back)));
    }
    rows.push(row);
  };
  ring(0.084, 0.034, -0.013); ring(0.076, 0.0435, -0.011); ring(0.069, 0.0435, -0.01); ring(0.062, 0.0412, -0.009);
  ring(0.042, 0.046, -0.002); ring(0.022, 0.05, 0.004); ring(0.006, 0.0538, 0.0095); ring(0, 0.0515, 0.0095); ring(0.0005, 0.001, 0.005);
  laid.sheet(rows.map((r) => r.slice().reverse()), (j, i) => c.set(j < 3 ? 0x1c1613 : 0x2f2723).multiplyScalar(0.8 + 0.12 * Math.sin(j * 2.7) + 0.1 * Math.sin(i * 1.9)).clone(), () => on, true);
}

/** Its ears and hooves (the hide's own look), and its hair: two geometries. */
export function* trimSteps(form: DonkeyForm): Generator<void, { horn: Geometry; hair: Geometry }, undefined> {
  const rng = mulberry(31), horn = new Laid(form), hair = new Laid(form), c = new Color(), down = new Vec3(0, -1, 0);
  for (const s of [1, -1] as const) {
    ear(horn, hair, s, rng);
    lids(horn, hair, s, rng);
    hoof(horn, s > 0 ? 0 : 1, FORE[4], s);
    hoof(horn, s > 0 ? 2 : 3, HIND[4], s);
  }
  // the line its lips meet in
  const lips = [...MOUTH, ...MOUTH.slice(0, 2).reverse().map(across)].map((p) => new Vec3(...p)), core = new Vec3(...onHead(0, 0.25, 0.066)), line: Vec3[] = [];
  for (let i = 0; i + 1 < lips.length; i++) for (let k = i ? 1 : 0; k <= 10; k++) {
    const p = lips[i].clone().lerp(lips[i + 1], k / 10), way = p.clone().sub(core);
    line.push(form.out(core, way.normalize(), 0.16, form.head));
  }
  const last = line.length - 1;
  horn.sheet(line.map((p, i) => {
    const run = line[Math.min(last, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize(), n = form.normal(p, form.head), over = run.cross(n), w = 0.0022 * Math.min(1, 0.2 + Math.min(i, last - i) * 0.16);
    return [-1, 0, 1].map((k) => p.clone().addScaledVector(over, k * w).addScaledVector(n, k ? 0.0004 : 0.0016));
  }), () => c.copy(DARK).clone(), () => joint('head'));
  yield;
  // its mane, short and upright from its withers to its poll, thickest over the nape, and the forelock between its ears
  const crest = (t: number): Vec3 => new Vec3(0, 0.98 + 0.5 * t, 0.17 + 0.46 * t);
  const spine = new Vec3(0, -0.62, 0.78).normalize().negate();
  for (let k = 0; k < 520; k++) {
    if (k % 60 === 59) yield;
    const t = rng() ** 0.85, foot = crest(t), root = form.out(new Vec3(0, foot.y - 0.16 * 0.78, foot.z + 0.16 * 0.62), spine, 0.35);
    const x = (rng() - 0.5) * 0.034, tall = (0.045 + 0.045 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.15))) * (0.75 + rng() * 0.5);
    root.x = x;
    const way = spine.clone().add(new Vec3(x * 9 + (rng() - 0.5) * 0.25, 0, (rng() - 0.5) * 0.35)).normalize();
    hair.blade(root.addScaledVector(way, -0.012), way, tall + 0.012, 0.0085, new Vec3((rng() - 0.4) * 0.25, -0.1, 0.05), new Vec3(k % 2 ? 0.8 : -0.8, 0.5, 0.2).normalize(), c.copy(DARK).lerp(WARM, rng() * 0.35), null);
  }
  for (let k = 0; k < 230; k++) {
    // (a shaggy forelock, fallen forward between its ears and down over its brow)
    const x = (rng() - 0.5) * 0.085, root = form.out(new Vec3(...onHead(x, -0.045 + rng() * 0.075, 0.02)), UNDER.clone().negate(), 0.2);
    const to = FACE.clone().multiplyScalar(0.55 + rng() * 0.4).addScaledVector(UNDER, -0.75 + rng() * 0.35).add(new Vec3(x * 5 + (rng() - 0.5) * 0.5, 0, 0)).normalize();
    hair.blade(root, to, 0.045 + rng() * 0.05, 0.0075, FACE.clone().multiplyScalar(0.35).addScaledVector(UNDER, 0.42), new Vec3((rng() - 0.5) * 0.7, 0.5, 0.8).normalize(), c.copy(DARK).lerp(WARM, rng() * 0.6), joint('head'));
  }
  yield;
  // fluff along its belly, its breast, its cheeks and behind its fetlocks
  const fluff = (from: Vec3, way: Vec3, far: number, lie: Vec3, long: number, wide = 0.0055, cheek = false): void => {
    const root = form.out(from, way, far), n = form.normal(root);
    if (cheek && root.y < onHead(0, 0.17, 0.2)[1] + 0.02) return;
    coat(root, n, c).multiplyScalar(1.05);
    const to = lie.clone().addScaledVector(n, 0.55 - lie.dot(n)).add(new Vec3((rng() - 0.5) * 0.4, (rng() - 0.5) * 0.2, (rng() - 0.5) * 0.4)).normalize();
    hair.blade(root.addScaledVector(n, -0.003), to, long * (0.7 + rng() * 0.6), wide, down.clone().multiplyScalar(0.2), n, c, null, 0.98);
  };
  for (let k = 0; k < 420; k++) {
    if (k % 60 === 59) yield;
    const z = -0.24 + rng() * 0.44, a = (rng() - 0.5) * 2.1;
    fluff(new Vec3(0, 0.75, z), new Vec3(Math.sin(a), -Math.cos(a), 0), 0.4, new Vec3(0, -0.5, -0.8), 0.034);
  }
  for (let k = 0; k < 60; k++) {
    if (k % 60 === 59) yield;
    const s = k % 2 ? 1 : -1, p = onHead(0, 0.0 + rng() * 0.17, 0.1), a = rng() * 1.5;
    fluff(new Vec3(...p), new Vec3(s * Math.cos(a), UNDER.y * Math.sin(a), UNDER.z * Math.sin(a)), 0.2, new Vec3(0, -0.9, -0.2), 0.014, 0.0045, true);
  }
  for (const [leg, foot] of [[0, FORE], [1, FORE], [2, HIND], [3, HIND]] as const) for (let k = 0; k < 26; k++) {
    const s = leg % 2 ? -1 : 1, a = (rng() - 0.5) * 1.7;
    fluff(new Vec3(foot[3][0] * s, foot[3][1] - 0.012 + rng() * 0.016, foot[3][2]), new Vec3(Math.sin(a), 0, -Math.cos(a)), 0.07, new Vec3(0, -1, -0.45), 0.032);
  }
  // its tail's tuft, hung from its lower half
  for (let k = 0; k < 300; k++) {
    const t = rng(), low = rng() < 0.75, from = low ? TAIL[2] : TAIL[1], to = low ? TAIL[3] : TAIL[2], a = rng() * Math.PI * 2;
    const root = new Vec3(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t), n = new Vec3(Math.sin(a), 0, Math.cos(a));
    hair.blade(root.addScaledVector(n, 0.008), new Vec3(n.x * 0.24, -1, n.z * 0.24).normalize(), (low ? 0.17 : 0.07) * (0.7 + rng() * 0.6), 0.009, n.clone().multiplyScalar(-0.12), n, c.copy(DARK).lerp(WARM, rng() * 0.45), joint(low ? 'tailTip' : 'tailMid'));
  }
  yield;
  return { horn: horn.geometry(), hair: hair.geometry() };
}
