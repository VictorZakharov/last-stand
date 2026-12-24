// The village's cats: one soft body sculpted standing and skinned to a skeleton of its own, so it bends as a cat does with
// no joint to be seen: it walks, sits on folded haunches with its tail round its feet, washes a paw, stretches and lies
// with its paws tucked in. From Kenneth, of one made of stiff pieces: "This model is a 1/10".
import { Attribute, Box3, Color, Geometry, Sphere, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { taperTube } from '../../entities/models/shapes';
import type { Part } from '../../entities/models/sdf';
import { fbm } from '../decorCarve';
import { tinted } from '../houseKit';
import { fur, partsOn, pelt, ramp, rigOf, v, clamp01, whole, type Joint, type Lies, type P3, type Piece, type Tones } from './pelt';
import type { Hold, Kind, Skin } from './quadruped';

/** its joints as it stands: each one's name, what it hangs from and where it is */
const TAIL = 9, TAIL_SEG = 0.034, TAIL_ROOT: P3 = [0, 0.25, -0.18];
const EYE = { x: 0.0146, y: 0.3338, z: 0.2217, r: 0.0089, out: 0.5 };
/** where its head goes, from where it's sculpted: a cat's neck is short and runs straight into its shoulders */
const HEAD: P3 = [0, -0.014, -0.02], set = ([x, y, z]: P3): P3 => [x, y + HEAD[1], z + HEAD[2]];
const JOINTS: Joint[] = [
  ['pelvis', null, [0, 0.232, -0.13]], ['loin', 'pelvis', [0, 0.245, -0.045]], ['ribs', 'loin', [0, 0.242, 0.045]],
  ['neck', 'ribs', [0, 0.262, 0.125]], ['head', 'neck', set([0, 0.32, 0.172])], ['lids', 'head', set([0, EYE.y, EYE.z])],
  ['earL', 'head', set([0.026, 0.36, 0.19])], ['earR', 'head', set([-0.026, 0.36, 0.19])],
  ...([['L', 1], ['R', -1]] as const).flatMap(([n, s]): Joint[] => [
    [`shoulder${n}`, 'ribs', [s * 0.03, 0.225, 0.095]], [`elbow${n}`, `shoulder${n}`, [s * 0.032, 0.138, 0.072]],
    [`wrist${n}`, `elbow${n}`, [s * 0.031, 0.052, 0.088]], [`paw${n}`, `wrist${n}`, [s * 0.031, 0.012, 0.1]],
    [`hip${n}`, 'pelvis', [s * 0.028, 0.225, -0.125]], [`stifle${n}`, `hip${n}`, [s * 0.036, 0.143, -0.085]],
    [`hock${n}`, `stifle${n}`, [s * 0.033, 0.078, -0.172]], [`foot${n}`, `hock${n}`, [s * 0.033, 0.012, -0.15]],
  ]),
  ...Array.from({ length: TAIL }, (_, k): Joint =>
    [`tail${k}`, k ? `tail${k - 1}` : 'pelvis', [0, TAIL_ROOT[1], TAIL_ROOT[2] - k * TAIL_SEG]]),
];
const RIG = rigOf(JOINTS), AT = RIG.at, { egg, limb } = partsOn(RIG);

/** The cat's whole body, each part moving with its bone. */
function bodyParts(): Part[] {
  const head = (at: P3, size: P3, melt: number): Part => egg('head', set(at), size, melt);
  const parts: Part[] = [
    egg('ribs', [0, 0.214, 0.07], [0.047, 0.068, 0.09], 0.03), egg('loin', [0, 0.218, -0.025], [0.046, 0.06, 0.088], 0.03),
    egg('pelvis', [0, 0.226, -0.115], [0.042, 0.054, 0.068], 0.03), egg('ribs', [0, 0.218, 0.115], [0.041, 0.056, 0.04], 0.03),
    // (its neck: a wedge from the depth of its chest to its skull, its throat one line from its chin down)
    limb('neck', [0, 0.238, 0.1], [0, 0.307, 0.152], 0.05, 0.034, 0.03), limb('neck', [0, 0.215, 0.128], [0, 0.292, 0.17], 0.038, 0.024, 0.034),
    // (its head, a wedge longer than it's high: a low skull, one slope from its brow to its nose, a small short muzzle)
    head([0, 0.339, 0.19], [0.0355, 0.0285, 0.041], 0.014), head([0, 0.316, 0.212], [0.024, 0.0145, 0.031], 0.014),
    limb('head', set([0, 0.3475, 0.206]), set([0, 0.3195, 0.2475]), 0.0185, 0.0068, 0.01), head([0, 0.3075, 0.2405], [0.0088, 0.0056, 0.0098], 0.006),
  ];
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const at = (name: string): P3 => AT.get(name + n)!;
    parts.push(
      head([s * 0.0212, 0.3215, 0.205], [0.0185, 0.0175, 0.023], 0.014), head([s * 0.0072, 0.3132, 0.2455], [0.0092, 0.0072, 0.0098], 0.006),
      egg(`shoulder${n}`, [s * 0.034, 0.198, 0.094], [0.022, 0.05, 0.036], 0.022), limb(`shoulder${n}`, [s * 0.033, 0.195, 0.09], at('elbow'), 0.028, 0.0185, 0.018),
      limb(`elbow${n}`, at('elbow'), at('wrist'), 0.0192, 0.0122, 0.01), limb(`wrist${n}`, at('wrist'), [s * 0.031, 0.022, 0.095], 0.0124, 0.0126, 0.008),
      egg(`paw${n}`, [s * 0.031, 0.0115, 0.106], [0.0155, 0.0122, 0.0205], 0.008),
      egg(`hip${n}`, [s * 0.034, 0.19, -0.113], [0.0235, 0.056, 0.05], 0.026), limb(`hip${n}`, [s * 0.033, 0.195, -0.112], at('stifle'), 0.038, 0.0265, 0.022),
      limb(`stifle${n}`, at('stifle'), at('hock'), 0.0285, 0.0112, 0.018), limb(`hock${n}`, at('hock'), [s * 0.033, 0.021, -0.153], 0.0108, 0.0116, 0.007),
      egg(`foot${n}`, [s * 0.033, 0.0112, -0.139], [0.0142, 0.0116, 0.0195], 0.008),
    );
    // (four toes to a paw, a groove between each)
    for (const [paw, z] of [[`paw${n}`, 0.1195], [`foot${n}`, -0.1255]] as const) for (const t of [-1.5, -0.5, 0.5, 1.5]) {
      parts.push(egg(paw, [s * (paw.startsWith('paw') ? 0.031 : 0.033) + t * 0.0062, 0.0078, z - Math.abs(t) * 0.0028], [0.0046, 0.0076, 0.0088], 0.0022));
    }
  }
  for (let k = 0; k < TAIL; k++) {
    const [x, y, z] = AT.get(`tail${k}`)!, thick = (n: number): number => 0.0125 - 0.0055 * (n / TAIL) ** 1.6;
    parts.push(limb(`tail${k}`, [x, y, z + (k ? 0 : 0.012)], [x, y, z - TAIL_SEG], thick(k), thick(k + 1), 0.004));
  }
  return parts;
}

const COATS = [
  { back: 0x474b54, side: 0x5d626c, pale: 0x7d828b, stripe: 0x2f3239, iris: 0x9db04e, nose: 0x45424a, bridge: 0x50545d, bars: 0.42, socks: false },
  { back: 0x834a25, side: 0x9c5f37, pale: 0xc9a07c, stripe: 0x4f2712, iris: 0xa89455, nose: 0x96655a, bridge: 0x935a34, bars: 0.9, socks: false },
];
type Coat = typeof COATS[number];
/** A tabby's coat: bars down its sides that lean with its ribs, a dark line along its back, rings round its legs and
 *  tail, an M on its brow and a line from each eye; pale under its chin, down its chest and belly. `fine`: for its hair, whose
 *  marks are too thin for the skin under it to hold. */
function tabby(c: Coat, fine: boolean): Tones {
  const back = new Color(c.back), side = new Color(c.side), pale = new Color(c.pale), stripe = new Color(c.stripe), rim = new Color(0x1d1511), bridge = new Color(c.bridge);
  return (at, normal, into) => {
    const face = at.y > 0.274 && at.z > 0.14, x = at.x, y = face ? at.y - HEAD[1] : at.y, z = face ? at.z - HEAD[2] : at.z;
    const ax = Math.abs(x), wander = fbm(x * 26 + 3, y * 26, z * 26, 2) - 0.5;
    // (its bars broken along their length, as a tabby's are: whole and even they were a toy's)
    const whole = 0.35 + 0.65 * ramp(0.4, 0.56, fbm(x * 44 + 11, y * 44, z * 44 + 5, 2)), sharp = fine ? 0.4 : 0.85;
    into.copy(side).lerp(back, ramp(-0.1, 0.8, normal.y));
    let bars = 0, white = 0;
    if (z < TAIL_ROOT[2] - 0.004) {
      bars = ramp(0.1, 0.1 + sharp, Math.sin(z * 118 + wander * 1.5)) * 0.8;
      if (z < TAIL_ROOT[2] - TAIL * TAIL_SEG + 0.035) bars = 1;
    } else if (face) {
      // (its head: thin lines back over its brow drawn together between its eyes, one from each eye's outer corner and
      // one under it along its cheek, a dark run from the inner corner down its nose)
      const front = ramp(0.205, 0.222, z), wavers = wander * 0.0016;
      const line = (from: number, to: number, height: number, falls: number, thick: number): number =>
        ramp(from - 0.002, from + 0.002, ax) * ramp(to + 0.004, to - 0.002, ax) * ramp(thick, thick * 0.35, Math.abs(y - height + (ax - from) * falls + wavers));
      if (y > 0.338) {
        const drawn = ax / (0.55 + ramp(0.34, 0.366, y) * 0.75);
        bars = (fine ? ramp(-0.1, 0.55, Math.cos(drawn * 1020 + wander * 1.4)) : 0.42) * ramp(0.0185, 0.0125, drawn) * ramp(0.338, 0.345, y);
        bars = Math.max(bars, (fine ? ramp(0.1, 0.6, Math.cos(ax * 480 + z * 90 + wander * 3)) : 0.35) * ramp(0.0165, 0.02, ax) * ramp(0.214, 0.2, z) * 0.8);
      }
      bars = Math.max(bars, line(0.0235, 0.05, 0.3335, 0.28, 0.0024), line(0.0195, 0.05, 0.3205, 0.1, 0.0022) * 0.9, line(0.026, 0.05, 0.3095, -0.1, 0.002) * 0.7);
      bars = Math.max(bars, ramp(0.0022, 0.0008, Math.hypot(ax - 0.0092 + (0.331 - y) * 0.12, Math.max(0, Math.abs(y - 0.3275) - 0.0045))) * front * 0.75);
      into.lerp(bridge, ramp(0.0085, 0.004, ax) * ramp(0.338, 0.326, y) * ramp(0.232, 0.242, z) * 0.5);
      white = Math.max(ramp(0.311, 0.304, y) * ramp(0.215, 0.235, z) * 0.8, ramp(0.317, 0.311, y) * ramp(0.234, 0.242, z) * 0.8, ramp(0.0075, 0.004, Math.hypot(ax - 0.0165, (y - 0.3448) * 1.7)) * front * 0.3);
      white = Math.max(white, ramp(0.006, 0.003, Math.hypot((ax - 0.0165) * 0.6, y - 0.3245)) * front * 0.25);
      if (z > 0.215 && Math.hypot(ax - EYE.x - 0.0035, (y - EYE.y) * 1.35) < 0.0042) { into.copy(rim); return; }
    } else if (y < 0.175) {
      bars = ramp(0.15, 0.15 + sharp, Math.sin(y * 235 + wander * 4)) * whole * ramp(-0.5, 0.35, normal.x * Math.sign(x));
      white = Math.max(c.socks ? ramp(0.036, 0.026, y) : ramp(0.02, 0.014, y) * 0.7, ramp(0.2, 0.8, -normal.y) * ramp(0.1, 0.14, y));
    } else {
      const down = 0.262 - y;
      bars = ramp(0.05, 0.05 + sharp, Math.sin((z + down * 0.34) * 215 + wander * 5.5)) * whole * ramp(0.105, 0.06, down);
      if (normal.y > 0.55) bars = Math.max(bars * 0.7, ramp(0.0085, 0.0045, ax + wander * 0.004));
      white = Math.max(ramp(0.3, 0.75, -normal.y), ramp(0.12, 0.165, z) * ramp(0.285, 0.21, y) * ramp(0.175, 0.2, y) * 0.8);
    }
    into.lerp(stripe, bars * 0.8 * c.bars).lerp(pale, clamp01(white));
    // (its hair's fine grain, along the way it lies)
    into.multiplyScalar(0.86 + 0.28 * fbm(x * 260, y * 90, z * 60, 2));
  };
}

/** An ear's height over its base and half its width there (m), and how far below its skin it's rooted (a share of its
 *  height). */
const EAR = { high: 0.0315, wide: 0.0185, root: 0.34 };
/** An ear: a cup of skin with a thickness to it, broad at its root and round at its tip, turned a little out; its edge
 *  furred, pink within, and soft hair lying across from its inner edge. From Kenneth, of tall cones with white needles
 *  standing out past them: "now fix ears". */
function ear(side: number, c: Coat): Piece[] {
  const base = v(side * 0.0235, 0.354, 0.187), up = v(side * 0.42, 1, -0.08).normalize();
  const facing = v(side * 0.62, 0, 1).normalize(), wide = new Vec3().crossVectors(up, facing).normalize().multiplyScalar(side), ahead = facing.clone().addScaledVector(up, -facing.dot(up)).normalize();
  const half = (t: number): number => EAR.wide * (t < 0 ? 1 + t * 1.9 : Math.max(0, 1 - t ** 1.75) ** 0.86);
  /** On the ear: `across` from its inner edge (-1) to its outer (1), `t` up it, `out` in front of its skin (m). Its
   *  outer edge bows, its middle is hollowed, its tip leans forward. */
  const on = (across: number, t: number, out: number): Vec3 => base.clone().addScaledVector(up, EAR.high * t)
    .addScaledVector(wide, half(t) * across * (across > 0 ? 1.08 : 0.94) - 0.002 * t)
    .addScaledVector(ahead, out - 0.0125 * (1 - across * across) * (1 - Math.max(0, t) * 0.8) + 0.0045 * t * t);
  const back = new Color(c.back).multiplyScalar(0.86), dark = new Color(c.stripe), pink = new Color(0xb98a7e), deep = new Color(0x7d544c), pale = new Color(c.pale), edge = new Color(c.side);
  const sheet = (inward: boolean): Geometry => {
    const rows = 14, cols = 16, position: number[] = [], color: number[] = [], index: number[] = [], tone = new Color();
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
      const t = -EAR.root + (1 + EAR.root) * j / rows, across = Math.sin((i / cols - 0.5) * Math.PI), thick = 0.0016 * Math.sqrt(1 - across * across) * (1 - Math.max(0, t) ** 4);
      position.push(...on(across, t, inward ? thick : -thick).toArray());
      if (inward) tone.copy(deep).lerp(pink, ramp(0.05, 0.5, t)).lerp(pale, ramp(0.35, 0.05, t) * ramp(0.2, -0.6, across) * 0.8).lerp(edge, Math.max(ramp(0.74, 0.93, Math.abs(across)), ramp(0.84, 0.96, t)));
      else tone.copy(back).lerp(dark, ramp(0.72, 0.95, t) * 0.7);
      color.push(tone.r, tone.g, tone.b);
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = j * (cols + 1) + i, q = p + cols + 1;
      index.push(...(inward === side > 0 ? [p, p + 1, q, p + 1, q + 1, q] : [p, q, p + 1, p + 1, q, q + 1]));
    }
    const g = new Geometry();
    g.setAttribute('position', new Attribute(Float32Array.from(position), 3));
    g.setAttribute('uv', new Attribute(new Float32Array(position.length / 3 * 2), 2));
    g.setAttribute('color', new Attribute(Float32Array.from(color), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const bone = side > 0 ? 'earL' : 'earR', tufts: Geometry[] = [];
  for (let k = 0; k < 26; k++) {
    // (two rows, longest at the root, each hair its own way: evenly laid they were a comb)
    const row = k % 2, off = Math.sin(k * 12.9898) * 0.5, t = -0.04 + (k / 26) * 0.5 + off * 0.03;
    const from = on(-0.9 + row * 0.16, t, 0.0006), to = on(-0.38 + row * 0.2 + off * 0.3 - k * 0.008, t + 0.42 - k * 0.009 + off * 0.1, 0.0035 + row * 0.002);
    tufts.push(taperTube([from, from.clone().lerp(to, 0.45).addScaledVector(ahead, 0.002).addScaledVector(wide, 0.0014), to], (u) => 0.00085 * (1 - u) + 0.00008, 4, 3));
  }
  return [sheet(false), sheet(true), ...tufts.map((g) => tinted(g, new Color(c.pale).lerp(new Color(c.side), 0.3).getHex()))].map((geometry) => ({ bone, geometry: geometry.translate(...HEAD) }));
}

/** Its eye's opening, in angles over the ball from its middle: how far to each corner, up and down, and how far its
 *  outer corner is tipped up (rad). */
const OPEN = { wide: 0.78, up: 0.34, down: 0.34, tip: 0.42 };
/** The place `r` out on the ball at (`a` out, `b` up). */
const onBall = (a: number, b: number, r: number): P3 => [Math.sin(a) * Math.cos(b) * r, Math.sin(b) * r, Math.cos(a) * Math.cos(b) * r];
/** A round sheet over the ball: `at(turn, k)` its place in angles, `k` from its middle or its inner edge out. */
function cap(r: number, rows: number, at: (turn: number, k: number) => [number, number], paint: (turn: number, k: number, into: Color) => void): Geometry {
  const cols = 36, position: number[] = [], color: number[] = [], index: number[] = [], tone = new Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const turn = i / cols * Math.PI * 2, [a, b] = at(turn, j / rows);
    position.push(...onBall(a, b, r));
    paint(turn, j / rows, tone.setScalar(1));
    color.push(tone.r, tone.g, tone.b);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = j * (cols + 1) + i, q = p + cols + 1;
    index.push(p, q, p + 1, p + 1, q, q + 1);
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(Float32Array.from(position), 3));
  g.setAttribute('normal', new Attribute(Float32Array.from(position, (n) => n / r), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(position.length / 3 * 2), 2));
  g.setAttribute('color', new Attribute(Float32Array.from(color), 3));
  g.setIndex(index);
  return g;
}

/** An eye: a ball set deep in an almond opening, its outer corner tipped up, the skin round it dark at its edge; its iris
 *  lit from below and golden about an upright pupil, the sky's light on it, and a lid that shuts under the skin. From
 *  Kenneth, of round balls with a dome for a lid that the pupil stood out of as it shut: "Cat needs better eyes". */
function eye(side: number, c: Coat): Piece[] {
  const { x, y, z, r, out } = EYE, { wide, up, down, tip } = OPEN;
  const iris = new Color(c.iris), deep = iris.clone().multiplyScalar(0.3), gold = iris.clone().lerp(new Color(0xc2b071), 0.4);
  const rim = new Color(0x1f1611), pale = new Color(c.side).lerp(new Color(c.pale), 0.12), coat = new Color(c.side);
  const place = (g: Geometry): Geometry => g.rotateY(side * out).translate(side * x, y, z);
  const tipped = (a: number, b: number): [number, number] => [a * Math.cos(tip) - side * b * Math.sin(tip), b * Math.cos(tip) + side * a * Math.sin(tip)];
  const ball = cap(r, 9, (turn, k) => [Math.cos(turn) * k, Math.sin(turn) * k], (turn, k, into) => {
    const fibres = 0.9 + 0.1 * Math.sin(turn * 18);
    into.copy(gold).lerp(iris, ramp(0.2, 0.5, k)).multiplyScalar((0.92 - 0.5 * Math.sin(turn) * k) * fibres).lerp(deep, ramp(0.6, 0.82, k));
  });
  const spot = (a: number, b: number, w: number, h: number, high: number, tone: number, point = 1): Geometry =>
    tinted(cap(r * high, 3, (turn, k) => [a + Math.cos(turn) * Math.abs(Math.cos(turn)) ** (point - 1) * w * k, b + Math.sin(turn) * h * k], () => {}), tone);
  // (the skin round it: from the opening's edge back under the fur of its face)
  const skin = cap(r * 1.06, 6, (turn, k) => {
    const sin = Math.sin(turn), a = Math.cos(turn) * wide, b = Math.sign(sin) * Math.abs(sin) ** 1.6 * (sin > 0 ? up : down), far = 1 + k * 0.42;
    return tipped(a * far, b * far + sin * k * 0.16);
  }, (_turn, k, into) => { into.copy(rim).lerp(pale, ramp(0.2, 0.42, k)).lerp(coat, ramp(0.45, 0.85, k)); });
  const lid = tinted(shapes.sphere(r * 1.035, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), (_x, py, _z, into) => into.copy(rim).lerp(coat, ramp(0.0004, 0.003, py)));
  return [
    ...[ball, spot(0, 0.02, 0.1, 0.42, 1.008, 0x050403, 1.4), spot(0.13 - side * 0.09, 0.17, 0.055, 0.06, 1.016, 0xffffff), spot(-0.2 - side * 0.09, -0.22, 0.045, 0.045, 1.016, 0xb9c2b0), skin]
      .map((g) => ({ bone: 'head', geometry: place(g).translate(...HEAD) })),
    // (shut over the back of its head as its eyes are open: turned down over them as it blinks)
    { bone: 'lids', geometry: lid.rotateX(-LID_OPEN).translate(side * x, y, z).translate(...HEAD) },
  ];
}
const LID_OPEN = 0.85;

/** Its nose's leather: a low wedge set flat in the end of its muzzle, broad across its wings and drawn in to its lip, a
 *  groove down its middle and a nostril cut into each wing, curling out. (From Kenneth, of a round button stood out in
 *  front of its face: "nose still looks a bit bit off".) */
function noseOf(c: Coat): Geometry {
  const cols = 32, rows = 22, position: number[] = [], color: number[] = [], index: number[] = [], leather = new Color(c.nose), tone = new Color();
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const a = i / cols * 2 - 1, b = j / rows, out = Math.abs(a);
    const wide = b < 0.62 ? 0.16 + 0.84 * ramp(0, 0.62, b) : 1 - 0.42 * ramp(0.62, 1, b) ** 1.4, edge = Math.min(1 - out, b * 1.6, (1 - b) * 2.2);
    const slit = ramp(0.2, 0.07, Math.hypot((out - 0.62) * 0.55, (b - 0.44 - (out - 0.62) * 0.35) * 1.5)), groove = ramp(0.13, 0, out) * ramp(0.72, 0.4, b);
    position.push(a * wide * 0.0051, 0.3298 + (b - 0.5) * 0.0068, 0.2552 - (b - 0.5) * 0.0034 + 0.0012 * ramp(0, 0.35, edge) - 0.0011 * out * out - 0.001 * slit - 0.0005 * groove);
    tone.copy(leather).multiplyScalar((0.7 + 0.42 * ramp(0.3, 0.95, b)) * (0.75 + 0.25 * ramp(0, 0.2, edge)) * (1 - 0.3 * groove) * (1 - 0.88 * slit));
    color.push(tone.r, tone.g, tone.b);
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const p = j * (cols + 1) + i, q = p + cols + 1;
    index.push(p, p + 1, q, p + 1, q + 1, q);
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(Float32Array.from(position), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(position.length / 3 * 2), 2));
  g.setAttribute('color', new Attribute(Float32Array.from(color), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Its nose, its mouth's line, its whiskers
 *  in rows on their dark spots. */
function features(c: Coat): Piece[] {
  const pieces: Geometry[] = [noseOf(c)];
  const line = (points: Vec3[], r: number, tone: number): void => { pieces.push(tinted(taperTube(points, (t) => r * (1 - t * 0.6), 7, 4), tone)); };
  line([v(0, 0.3262, 0.2562), v(0, 0.3232, 0.2562), v(0, 0.3192, 0.2548)], 0.00045, 0x2f1c17);
  for (const s of [-1, 1]) {
    line([v(0, 0.3192, 0.2546), v(s * 0.0038, 0.3164, 0.254), v(s * 0.0085, 0.3152, 0.2502), v(s * 0.013, 0.3158, 0.2438)], 0.0004, 0x3a241d);
    for (let k = 0; k < 9; k++) {
      const row = k % 3, col = Math.floor(k / 3), from = v(s * (0.0098 + col * 0.0024), 0.3222 - row * 0.0028, 0.2525 - col * 0.0032 - row * 0.0004);
      const long = 0.042 - col * 0.009, to = from.clone().add(v(s * long, 0.006 - row * 0.011, 0.006 - col * 0.012));
      line([from, from.clone().lerp(to, 0.5).add(v(0, 0.0035, 0.003)), to], 0.00024, 0xc9c4ba);
      pieces.push(tinted(shapes.sphere(0.0006, 6, 4).translate(from.x, from.y, from.z), 0x6b4a38));
    }
  }
  return pieces.map((geometry) => ({ geometry: geometry.translate(HEAD[0], HEAD[1] - 0.0095, HEAD[2] - 0.0012), bone: 'head' }));
}

/** The short hair of its face: laid from its nose up over its brow and back along its cheeks, longest at their ruff; none
 *  on its nose, its lips or round its eyes. */
const face: Lies = (at, _up, flow) => {
  if (at.y < 0.274 || at.z < 0.14) return null;
  const y = at.y - HEAD[1], z = at.z - HEAD[2], ax = Math.abs(at.x), ruff = ramp(0.021, 0.032, ax) * ramp(0.328, 0.314, y) * ramp(0.222, 0.205, z);
  if (Math.hypot(ax - EYE.x - 0.0035, (y - EYE.y) * 1.4) < 0.0086 && z > 0.21) return null;
  if (z > 0.244 && ax < 0.0056 && y > 0.314 && y < 0.3245) return null;
  flow.multiplyScalar(0.5).add(v(at.x * 14, (y - 0.313) * 12, -0.28 - (0.25 - z) * 9));
  if (y < 0.312) flow.y -= 0.35;
  return { long: 0.0042 + 0.002 * ramp(0.245, 0.22, z) + 0.003 * ruff, stands: 0.05 + ruff * 0.04, wide: 0.1, varies: 0.4, flat: true };
};

/** Its fur lying back along its body and down its legs. */
const lies: Lies = (at, _up, flow) => {
  const tail = at.z < TAIL_ROOT[2];
  if ((at.y > 0.274 && at.z > 0.14) || at.y < 0.03) return null;
  flow.y = at.y < 0.19 ? -1 : -0.35;
  flow.z = at.y < 0.19 && !tail ? -0.2 : -1;
  return { long: tail ? 0.011 : at.y < 0.16 ? 0.0065 : 0.0095, stands: 0.05, wide: 0.1, varies: 0.24, flat: !tail };
};

/** A cat of coat `k` made: as it's seen near by, and from across the green. */
export function* catSkin(k: number): Generator<void, Skin, undefined> {
  const c = COATS[k % COATS.length], tones = tabby(c, false), hair = tabby(c, true), parts = bodyParts(), box = new Box3(v(-0.075, -0.006, -0.52), v(0.075, 0.395, 0.27));
  const body = yield* pelt(parts, box, 0.0045, tones, JOINTS.length, 0.0095, RIG);
  const bits = [...ear(1, c), ...ear(-1, c), ...eye(1, c), ...eye(-1, c), ...features(c)];
  yield;
  // (its hair a lot at a time: all at once it held the page up for 140 ms)
  const coat: Piece[] = [];
  for (let lot = 0; lot < 8; lot++) {
    coat.push({ geometry: lot % 2 ? fur(body, 1875, 61 + k + lot * 7, face, hair) : fur(body, 1625, 31 + k + lot * 7, lies, hair) });
    yield;
  }
  const near = whole([{ geometry: body }, ...coat, ...bits], RIG);
  yield;
  const far = whole([{ geometry: yield* pelt(parts, box, 0.0125, tones, JOINTS.length, 0.0095, RIG) }, ...ear(1, c), ...ear(-1, c)], RIG);
  for (const g of [near, far]) g.boundingSphere = new Sphere(v(0, 0.19, -0.05), 0.5);
  return { near, far };
}

// --- how it holds itself ----------------------------------------------------------------------------------------------

const even = (n: number): number[] => Array.from({ length: TAIL }, () => n);
const STAND: Hold = {
  y: 0.228, z: -0.13, pelvis: 0.03, loin: -0.03, ribs: 0, neck: 0.22, head: 0.02, front: 0.1, wrist: 0, hind: -0.15, hock: 0, spread: 0, lids: 0.1,
  yaw: even(0), rise: [-0.75, -0.95, -0.9, -0.65, -0.35, -0.05, 0.25, 0.5, 0.65],
};
const WALKS: Hold = { ...STAND, y: 0.229, neck: 0.42, head: 0.05, lids: 0, rise: [0.35, 0.85, 1.15, 1.3, 1.35, 1.3, 1.1, 0.7, 0.15] };
/** its tail laid round one side to its front paws */
const ROUND = [1.5, 2.1, 2.75, 3.05, 3.1, 3.15, 3.3, 3.8, 4.4];
const SITS: Hold = {
  y: 0.073, z: -0.098, pelvis: -0.62, loin: -0.86, ribs: -0.9, neck: -0.28, head: 0.02, front: 0.082, wrist: 0, hind: 0.018, hock: 1.24, spread: 0.013, lids: 0.18,
  yaw: ROUND, rise: [-0.95, -0.25, ...even(0).slice(2)],
};
const LIES: Hold = {
  y: 0.07, z: -0.085, pelvis: -0.5, loin: -0.1, ribs: 0.3, neck: 0.3, head: 0.1, front: 0.105, wrist: 1.45, hind: -0.03, hock: 1.24, spread: 0.014, lids: 0.42,
  yaw: ROUND, rise: [-1.0, -0.3, ...even(0).slice(2)],
};
const STRETCHES: Hold = {
  y: 0.236, z: -0.15, pelvis: 0.42, loin: 0.62, ribs: 0.3, neck: -0.35, head: -0.2, front: 0.235, wrist: 0.75, hind: -0.17, hock: -0.05, spread: 0, lids: 0.95,
  yaw: even(0), rise: [0.7, 1.1, 1.35, 1.4, 1.2, 0.9, 0.5, 0.1, -0.2],
};

const FEEDS: Hold = { ...STAND, neck: 1.47, head: 0.92 };

/** The village's cats, their heads broad. */
export const CAT: Kind = {
  rig: RIG, size: 1.12, head: 1.2, unit: 1, stride: 0.33, pace: 1.25, planted: 0.66, lift: 0.024, supple: 1.5, leads: [0, 0.018], lids: 1.99, washes: [0.256, 0.172],
  holds: { stand: STAND, walk: WALKS, sit: SITS, lie: LIES, stretch: STRETCHES, feed: FEEDS },
  waves: { tip: 0.42, root: 0, lags: 2.2, laid: 0 },
};
