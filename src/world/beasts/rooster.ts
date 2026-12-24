// The yard's two roosters, told from the hens across the green by their build: half as tall again and upright, a big comb
// and wattles, a cape of long hackles, saddle plumes over the rump and a tail of arched sickles. One is copper and
// black, the other silver and black, a little lighter. They go about as a hen does (`Fowl`), crow, and face each other
// with their hackles raised, leaping with their wings beating (game/roosterScuffle.ts). From Kenneth: "we need roosters
// too", and "have them fight once in a while with eachother".
import { Attribute, Box3, Color, Geometry, Material, Quat, Sphere, Vec3 } from '../../engine/api/index.ts';
import { taperTube } from '../../entities/models/shapes';
import type { Part } from '../../entities/models/sdf';
import type { Pose } from '../animals';
import { fbm } from '../decorCarve';
import { tinted, type Tone } from '../houseKit';
import { features, Fowl, type Frame, fromAfar, SHANK, shanks } from './hen';
import { fur, partsOn, pelt, ramp, rigOf, v, whole, type Joint, type Lies, type Piece, type Tones } from './pelt';
import type { Skin } from './quadruped';
import { BEATS } from './scuffle';

/** where round his neck his hackles hang from (rad from ahead), each a joint that swings them out */
const RUFFS = Array.from({ length: 8 }, (_, k) => (k + 0.5) * Math.PI / 4);
const RUFF = { y: 0.434, z: 0.112, r: 0.02, wide: 0.0068 };
/** the rings of his cape: how many hackles, how high they hang from and how long (m); from across the green, one */
const RINGS = [[28, 0.404, 0.078], [28, 0.426, 0.07], [24, 0.444, 0.05]] as const, RING_FAR = [[20, 0.43, 0.084]] as const;
/** his spread wing: from his shoulder to its wrist, and from there to its tip's root (m) */
const WING = { arm: 0.088, hand: 0.05 };
/** how much of a wing's beat is its stroke down */
const DOWN = 0.42;
const JOINTS: Joint[] = [
  ['body', null, [0, 0.27, 0]], ['tail', 'body', [0, 0.33, -0.082]], ['neck', 'body', [0, 0.312, 0.074]], ['nape', 'neck', [0, 0.39, 0.106]],
  ['head', 'nape', [0, 0.468, 0.11]], ['lids', 'head', [0, 0.476, 0.128]], ['jaw', 'head', [0, 0.4655, 0.124]],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`wing${n}`, 'body', [s * 0.058, 0.318, 0.05]], [`fan${n}`, 'body', [s * 0.05, 0.322, 0.04]],
    [`hand${n}`, `fan${n}`, [s * (0.05 + WING.arm), 0.326, 0.044]], [`hip${n}`, 'body', [s * 0.038, 0.232, 0.008]],
    [`hock${n}`, `hip${n}`, [s * 0.04, 0.122, -0.036]], [`foot${n}`, `hock${n}`, [s * 0.04, 0.011, 0.004]],
  ]),
  ...RUFFS.map((a, k): Joint => [`ruff${k}`, 'nape', [Math.sin(a) * RUFF.r, RUFF.y, RUFF.z + Math.cos(a) * RUFF.r]]),
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);
const FRAME: Frame = { rig: RIG, stride: 0.33, planted: 0.6, lift: 0.042, pace: 1.12, peck: { tips: 0.9, drops: 0.055, y: 0.056, z: 0.2 } };

/** his back, his breast and thighs, his hackles from their roots to their ends, his saddle's plumes, a bar across his
 *  wing, his sickles and the light along them */
const COATS = [
  { back: 0x7d2312, breast: 0x1a1512, hackle: 0xc7571a, ends: 0xf2ad3c, saddle: 0xd9801f, bar: 0x1c5148, tail: 0x0f2c27, sheen: 0x1f5a49 },
  { back: 0xcfcbc0, breast: 0x14151a, hackle: 0xf4f0e4, ends: 0xd6d2c6, saddle: 0xefeadc, bar: 0x263c63, tail: 0x10131c, sheen: 0x26365a },
];
type Coat = typeof COATS[number];

function bodyParts(): Part[] {
  const parts: Part[] = [
    egg('body', [0, 0.272, 0.022], [0.07, 0.078, 0.09], 0.04), egg('body', [0, 0.286, 0.074], [0.057, 0.068, 0.05], 0.04),
    egg('body', [0, 0.308, -0.058], [0.044, 0.042, 0.056], 0.04), egg('body', [0, 0.25, -0.044], [0.043, 0.042, 0.048], 0.035),
    limb('neck', [0, 0.312, 0.07], [0, 0.392, 0.104], 0.048, 0.03, 0.035), limb('nape', [0, 0.386, 0.104], [0, 0.462, 0.11], 0.03, 0.0185, 0.02),
    egg('head', [0, 0.473, 0.118], [0.0188, 0.0188, 0.0235], 0.01),
  ];
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    parts.push(
      egg(`wing${n}`, [s * 0.063, 0.29, 0], [0.0165, 0.041, 0.072], 0.008), egg(`wing${n}`, [s * 0.052, 0.29, -0.07], [0.009, 0.019, 0.04], 0.008),
      egg(`hip${n}`, [s * 0.04, 0.208, 0.004], [0.027, 0.046, 0.034], 0.022), limb(`hip${n}`, [s * 0.04, 0.186, -0.006], AT.get(`hock${n}`)!, 0.022, 0.0084, 0.01),
    );
  }
  return parts;
}

function coatOf(c: Coat): Tones {
  const back = new Color(c.back), breast = new Color(c.breast), hackle = new Color(c.hackle), bar = new Color(c.bar), saddle = new Color(c.saddle), red = new Color(0xb3261d), shank = new Color(SHANK);
  return ({ x, y, z }, normal, into) => {
    into.copy(breast).lerp(back, ramp(0.262, 0.3, y) * ramp(0.09, 0.05, z));
    // (across his folded wing: a bar, and its flights under it the back's again, darker)
    if (Math.abs(x) > 0.05) into.lerp(bar, ramp(0.012, 0.004, Math.abs(y - 0.284 + z * 0.12)));
    into.lerp(saddle, ramp(-0.02, -0.06, z) * ramp(0.29, 0.32, y) * ramp(0, 0.5, normal.y)).lerp(hackle, ramp(0.345, 0.38, y));
    if (y > 0.45 && z > 0.118) into.lerp(red, ramp(0.0175, 0.0125, Math.hypot(y - 0.471, (z - 0.13) * 0.85)));
    if (y < 0.14) into.lerp(shank, ramp(0.136, 0.126, y));
    into.multiplyScalar(0.84 + 0.3 * fbm(x * 90, y * 90, z * 60, 2));
  };
}

const laid: Lies = ({ x, y, z }, _up, flow) => {
  if (y < 0.146 || (y > 0.452 && z > 0.118)) return null;
  flow.x *= 0.3;
  flow.y = -0.35;
  flow.z = -1;
  if (y > 0.445) return { long: 0.013, stands: 0.1, wide: 0.28, edge: 1 };
  if (y > 0.345 && z > 0.035) { flow.y = -1; flow.z = -0.2; return { long: 0.04, stands: 0.08, wide: 0.15, edge: 1.1 }; }
  if (z > 0.07 || y < 0.235) { flow.y = -0.95; return { long: 0.028, stands: 0.12, wide: 0.38, edge: 1.25 }; }
  if (Math.abs(x) > 0.045 && y < 0.298 && z < 0.01) { flow.y = 0.04; return { long: 0.058, stands: 0.05, wide: 0.17, edge: 0.75 }; }
  return { long: 0.032, stands: 0.1, wide: 0.36, edge: 0.85 };
};

/** One plume along `spine`, `wide` at its widest (m, either side), its face toward `faces`, seen from both sides:
 *  pointed as a hackle is, or `round` at its end as a sickle or a flight is. */
function plume(spine: readonly Vec3[], wide: number, faces: Vec3, tone: Tone, round = false): Geometry {
  const rows = (spine.length - 1) * 2, position: number[] = [], index: number[] = [];
  const at = (t: number): Vec3 => {
    const k = Math.min(spine.length - 2, Math.floor(t * (spine.length - 1))), f = t * (spine.length - 1) - k;
    const [a, b, c, d] = [spine[Math.max(0, k - 1)], spine[k], spine[k + 1], spine[Math.min(spine.length - 1, k + 2)]];
    return a.clone().multiplyScalar(-0.5 * f + f * f - 0.5 * f ** 3).addScaledVector(b, 1 - 2.5 * f * f + 1.5 * f ** 3)
      .addScaledVector(c, 0.5 * f + 2 * f * f - 1.5 * f ** 3).addScaledVector(d, -0.5 * f * f + 0.5 * f ** 3);
  };
  // (each side a sheet of its own, so each is lit as it faces)
  for (const side of [1, -1]) {
    const first = position.length / 3;
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, on = at(t), way = at(Math.min(1, t + 0.03)).sub(at(Math.max(0, t - 0.03))).normalize();
      const toward = faces.clone().addScaledVector(way, -faces.dot(way)).normalize(), across = new Vec3().crossVectors(way, toward);
      const w = wide * (round ? Math.sqrt(Math.max(0, 1 - t ** 6)) * Math.min(1, 0.4 + t * 2) : Math.min(1, 0.45 + t * 1.6) * (1 - t ** 2.4)) + 0.0003;
      for (const u of [-1, 0, 1]) position.push(...on.clone().addScaledVector(across, u * w).addScaledVector(toward, (u ? -0.28 : 0) * w + side * 0.0003).toArray());
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < 2; i++) {
      const p = first + j * 3 + i, q = p + 3;
      index.push(...(side > 0 ? [p, p + 1, q, p + 1, q + 1, q] : [p, q, p + 1, p + 1, q, q + 1]));
    }
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(Float32Array.from(position), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(position.length / 3 * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return tinted(g, tone);
}

/** From `a` at a plume's root to `b` at its end, `long` off. */
const along = (root: Vec3, long: number, a: Color, b: Color): Tone => (x, y, z, into) => into.copy(a).lerp(b, ramp(0.1, 1, Math.hypot(x - root.x, y - root.y, z - root.z) / long));

/** His sickles, over his tail's stiff fan. */
function tailOf(c: Coat): Piece[] {
  const pieces: Piece[] = [], tail = new Color(c.tail), sheen = new Color(c.sheen), saddle = new Color(c.saddle);
  for (const s of [1, -1]) {
    for (let k = 0; k < 6; k++) {
      const up = 1.32 - k * 0.2, from = v(s * (0.003 + k * 0.004), 0.336 - k * 0.006, -0.082), way = v(s * (0.06 + k * 0.05), Math.sin(up), -Math.cos(up)).normalize();
      const at = (long: number): Vec3 => from.clone().addScaledVector(way, long);
      pieces.push({ bone: 'tail', geometry: plume([from, at(0.07), at(0.14)], 0.02, v(s, 0.12, 0.1), along(from, 0.14, tail, tail.clone().multiplyScalar(1.5)), true) });
    }
    // (up out of it, over and down behind him: the first two the longest)
    for (let k = 0; k < 9; k++) {
      const odd = (k * 5) % 3, long = 0.27 - k * 0.018 + odd * 0.008, up = 0.18 - k * 0.013 + ((k * 7) % 4) * 0.006, x = s * (0.004 + k * 0.0042), from = v(x, 0.334 - k * 0.003, -0.08);
      const spine = [[1, 0, 0], [1.5, 0.62, 0.1], [2.2, 1, 0.34], [2.9, 0.96, 0.62], [3.5, 0.58, 0.86], [3.9, 0.02, 0.98]].map(([out, y, z]) => v(x * out, 0.334 - k * 0.003 + up * y, -0.08 - long * z));
      pieces.push({ bone: 'tail', geometry: plume(spine, 0.0125 - k * 0.0004, v(s, 0.25, 0), along(from, long, tail, odd ? sheen : sheen.clone().multiplyScalar(1.35))) });
    }
    // (his saddle's plumes, hung over his rump either side of his tail)
    for (let k = 0; k < 9; k++) {
      const z = -0.03 - (k % 5) * 0.012, x = s * (0.024 + k * 0.0036), from = v(x, 0.347 - k * 0.0035, z);
      const spine = [from, v(x + s * 0.016, 0.33 - k * 0.004, z - 0.035), v(x + s * 0.024, 0.288 - k * 0.004, z - 0.062), v(x + s * 0.026, 0.243 - k * 0.003, z - 0.074)];
      pieces.push({ bone: 'body', geometry: plume(spine, 0.0072, v(s, 0.5, -0.4), along(from, 0.12, new Color(c.back).lerp(saddle, 0.5), saddle)) });
    }
  }
  return pieces;
}

/** His cape: narrow hackles in three rings down his neck, each hung from the two joints either side of it. Clumped on
 *  one joint each, they stood out raised as eight petals (from Kenneth: "Rooster neck looks like a flower"). */
function cape(c: Coat, rings: readonly (readonly [count: number, y: number, long: number])[]): Piece[] {
  const hackle = new Color(c.hackle), ends = new Color(c.ends), deep = hackle.clone().lerp(new Color(c.back), 0.45);
  return rings.flatMap(([count, y, length], ring) => Array.from({ length: count }, (_, k): Piece => {
    const a = (k + ring * 0.37) / count * Math.PI * 2, odd = Math.sin(k * 12.9 + ring * 4.1), out = v(Math.sin(a), 0, Math.cos(a));
    const long = length * (0.94 + 0.1 * odd) - Math.max(0, out.z) * 0.014, r = RUFF.r + (RUFF.y - y) * 0.3, from = v(out.x * r, y, RUFF.z - (RUFF.y - y) * 0.25 + out.z * r);
    // (down over his neck as it widens to his shoulders, and leaning back with it)
    const at = (t: number): Vec3 => from.clone().addScaledVector(out, t * 0.024 + t * t * 0.008).add(v(Math.cos(a) * odd * 0.004 * t, -t * long, -t * long * 0.24));
    const tip = hackle.clone().lerp(ends, 0.3 + 0.2 * odd), geometry = plume([at(0), at(0.5), at(1)], RUFF.wide, out.clone().setY(0.35), along(from, long, deep, tip));
    const n = geometry.attributes.position.count, index = new Float32Array(n * 4), weight = new Float32Array(n * 4);
    const on = (a / (Math.PI * 2) * RUFFS.length - 0.5 + RUFFS.length) % RUFFS.length, first = Math.floor(on), share = on - first;
    for (let q = 0; q < n; q++) {
      index[q * 4] = RIG.bone.get(`ruff${first}`)!; index[q * 4 + 1] = RIG.bone.get(`ruff${(first + 1) % RUFFS.length}`)!;
      weight[q * 4] = 1 - share; weight[q * 4 + 1] = share;
    }
    geometry.setAttribute('skinIndex', new Attribute(index, 4));
    geometry.setAttribute('skinWeight', new Attribute(weight, 4));
    return { geometry };
  }));
}

/** His wings spread, folded away against him till he beats them: an arm and a hand, each its joint, its flights hung
 *  from them back and out, and two rows of shorter feathers over their roots. */
function wings(c: Coat): Piece[] {
  const back = new Color(c.back), bar = new Color(c.bar), dark = new Color(c.breast), pale = new Color(c.saddle);
  return ([['L', 1], ['R', -1]] as const).flatMap(([n, s]) => {
    const from = v(...AT.get(`fan${n}`)!), wrist = v(...AT.get(`hand${n}`)!), tip = wrist.clone().add(v(s * WING.hand, 0.002, -0.012)), pieces: Piece[] = [];
    /** `count` feathers from `a` to `b` on `bone`, turned from `t0` to `t1` (rad back from straight out), `l0` to `l1` long. */
    const row = (bone: string, a: Vec3, b: Vec3, count: number, [t0, t1]: number[], [l0, l1]: number[], wide: number, up: number, root: Color, end: Color): void => {
      for (let k = 0; k < count; k++) {
        const u = count > 1 ? k / (count - 1) : 0, turn = t0 + (t1 - t0) * u, l = l0 + (l1 - l0) * u, on = a.clone().lerp(b, u).add(v(0, up - k * 0.0004, 0));
        // (each bowed down along its length, as an open wing's is)
        const at = (t: number): Vec3 => on.clone().add(v(s * Math.cos(turn) * l * t, 0.006 * t - 0.024 * t * t, -Math.sin(turn) * l * t));
        pieces.push({ bone: `${bone}${n}`, geometry: plume([at(0), at(0.5), at(1)], wide, v(0, 1, 0), along(on, l, root, end), true) });
      }
    };
    const flight = dark.clone().lerp(pale, 0.3);
    row('fan', from, wrist, 8, [1.66, 1.36], [0.1, 0.118], 0.0128, 0, dark, flight);
    row('hand', wrist, tip, 8, [1.3, 0.3], [0.122, 0.13], 0.0112, 0, dark, flight);
    row('fan', from, wrist, 8, [1.62, 1.36], [0.062, 0.066], 0.0125, 0.005, bar, bar.clone().multiplyScalar(1.3));
    row('hand', wrist, tip, 6, [1.3, 0.5], [0.066, 0.056], 0.0105, 0.005, bar, bar.clone().multiplyScalar(1.3));
    row('fan', from, wrist, 8, [1.6, 1.36], [0.036, 0.036], 0.0125, 0.009, back, back);
    row('hand', wrist, tip, 5, [1.3, 0.6], [0.036, 0.028], 0.01, 0.009, back, back);
    pieces.push(
      { bone: `fan${n}`, geometry: tinted(taperTube([from.clone().add(v(-s * 0.012, 0, 0)), from.clone().lerp(wrist, 0.5).add(v(0, 0.004, 0.006)), wrist], (t) => 0.0125 - 0.005 * t, 8, 8), c.back) },
      { bone: `hand${n}`, geometry: tinted(taperTube([wrist, wrist.clone().lerp(tip, 0.5), tip], (t) => 0.0075 * (1 - 0.7 * t), 7, 6), c.back) },
    );
    return pieces;
  });
}

/** The spurs at the back of his shanks. */
const spurs = (): Piece[] => (['L', 'R'] as const).map((n) => {
  const [x, , z] = AT.get(`hock${n}`)!, y = 0.052, k = z * 0.42;
  return { bone: `hock${n}`, geometry: tinted(taperTube([v(x, y, k - 0.004), v(x * 0.9, y + 0.002, k - 0.015), v(x * 0.82, y + 0.009, k - 0.025)], (t) => 0.0038 * (1 - t) + 0.0005, 5, 6), 0xb9a582) };
});

/** A rooster of coat `k` made: as he's seen near by, and from across the green. */
export function* roosterSkin(k: number): Generator<void, Skin, undefined> {
  const c = COATS[k], tones = coatOf(c), parts = bodyParts(), box = new Box3(v(-0.09, 0.1, -0.13), v(0.09, 0.505, 0.155));
  const plumes = [...tailOf(c), ...wings(c)], bits = features(RIG, 2);
  yield;
  const body = yield* pelt(parts, box, 0.0062, tones, JOINTS.length);
  const legs = yield* shanks(RIG);
  yield;
  const near = whole([{ geometry: body }, { geometry: legs }, { geometry: fur(body, 1900, 91 + k, laid) }, ...plumes, ...cape(c, RINGS), ...spurs(), ...bits], RIG);
  yield;
  const far = yield* fromAfar(RIG, parts, box, tones, [...plumes, ...cape(c, RING_FAR), ...bits.filter(({ bone, geometry }) => bone === 'head' && geometry.attributes.position.count > 700)]);
  // (round his spread wings and his leap's kick too)
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.29, -0.05), 0.5);
  return { near, far };
}

/** how far round each joint of his hackles swings out raised (rad) */
const RAISED = 0.46;

/** One rooster. */
export class Rooster extends Fowl {
  constructor(skin: Skin, material: Material, size: number) {
    super(FRAME, skin, material, size);
  }

  override pose(now: Pose): void {
    super.pose(now);
    const { ruff = 0, flap = 0, crow = 0, t } = now, trembles = Math.sin(t * 27) * 0.02 * ruff;
    RUFFS.forEach((a, k) => {
      // (his ruff's front lies closer, his beak over it)
      const out = ruff * RAISED * (0.8 - 0.2 * Math.cos(a)) + crow * 0.12 + trembles;
      this.bone(`ruff${k}`).quaternion.setFromAxisAngle(v(-Math.cos(a), 0, Math.sin(a)), out);
    });
    this.bone('jaw').rotation.x = crow * 0.5;
    this.beats(now.beat ?? t * BEATS, ramp(0, 0.7, flap));
    // (his tail: fanned down behind him as he leaps or crows)
    this.bone('tail').rotation.x += -(now.air ?? 0) * 0.35 - crow * 0.2 + (now.low ?? 0) * 0.12;
  }

  /** His wings `open` (0 folded to 1), `beat` strokes in: thrown down and forward spread, their tips bent up by the air,
   *  then drawn up half folded at the wrist, slower. */
  private beats(beat: number, open: number): void {
    const u = beat - Math.floor(beat), turn = Math.PI * 2 * (u < DOWN ? u / DOWN / 2 : 0.5 + (u - DOWN) / (1 - DOWN) / 2);
    const down = Math.sin(turn), high = 0.18 + 0.88 * Math.cos(turn), up = Math.max(0, -down), shut = 1 - open;
    const x = v(1, 0, 0), y = v(0, 1, 0), z = v(0, 0, 1), size = open > 0.001 ? 0.3 + 0.7 * open : 0.01;
    for (const [n, s] of [['L', 1], ['R', -1]] as const) {
      const fan = this.bone(`fan${n}`), hand = this.bone(`hand${n}`), wing = this.bone(`wing${n}`);
      fan.scale.setScalar(size);
      fan.quaternion.setFromAxisAngle(z, s * (high * open - 0.25 * shut)).multiply(new Quat().setFromAxisAngle(y, s * (1.35 * shut + up * 0.3 - Math.max(0, down) * 0.12)))
        .multiply(new Quat().setFromAxisAngle(x, 0.32 * down * open));
      hand.quaternion.setFromAxisAngle(z, s * (down * 0.42 - up * 0.2) * open).multiply(new Quat().setFromAxisAngle(y, s * (0.9 * shut + up * 0.95 * open)));
      // (what lies folded at his side goes out into it)
      wing.scale.set(1 - 0.75 * open, 1 - 0.3 * open, 1 - 0.3 * open);
    }
  }
}
