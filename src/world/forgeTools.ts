// What the blacksmith's forge works with (data/forge.ts lays it out; its building is world/forge.ts): the anvil on its
// stump, the quench tub, the grindstone, the bellows, the bench, the coal, the rack of finished swords, and the wall of
// what the smith has made. What moves (the bellows' leaves, the wheel, the swords as they're hung) is a part of its
// own, handed back for the smith's work to move (world/smithLife.ts).
import { floats, Geometry, type Material, Mesh, Node, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ANVIL, BELLOWS, BENCH, COAL, FRAME, GRINDSTONE, QUENCH, STOCK, SWORD_RACK } from '../data/forge';
import { clamp, mulberry } from '../util';
import { onTheMove } from './behindWalls';
import { Batch, drawn, type ForgeMats } from './forgeKit';
import { hiltOf } from './hilts';

const IRON = [0x4a4c52, 0x43454b, 0x52555b], BLACK = 0x2c2d31, STEEL = 0x868d96, BRIGHT = 0xa3aab2, BRASS = 0xb08a45, COPPER = 0xa8653f;
const OAK = [0x8a6446, 0x7c583c, 0x956e4e], PALE = [0xb08a62, 0xa27c56], DARK = 0x57402e;
const LEATHER_DARK = 0x4e3020, HIDE_RED = 0x6b2f22;

/** The batches the still tools are laid into: the wood, the metal, the stone and the hides that stand free. */
export interface Trays { wood: Batch; metal: Batch; stone: Batch; hide: Batch }

/** A blade's flat bar, point toward -y from its guard at 0: a diamond across, a fuller down its upper half. */
export function bladeGeometry(long: number, half: number, thick: number): Geometry {
  const at: number[] = [], index: number[] = [], uv: number[] = [];
  const steps = 10;
  for (const side of [-1, 1]) for (let k = 0; k < steps; k++) {
    const ring = (kk: number): [number, number, number][] => {
      const t = kk / steps, w = half * (1 - 0.32 * t) * (t > 0.86 ? Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2)) : 1);
      const deep = thick / 2 * (1 - 0.4 * t) * (w > 0.001 ? 1 : 0.2), fuller = t < 0.62 ? 0.45 : 1 - Math.max(0, 0.7 - t) * 6;
      return [[-w, -t * long, 0], [-w * 0.34, -t * long, side * deep], [0, -t * long, side * deep * fuller], [w * 0.34, -t * long, side * deep], [w, -t * long, 0]];
    };
    const a = ring(k), b = ring(k + 1);
    for (let j = 0; j < 4; j++) {
      const from = at.length / 3;
      for (const p of [a[j], a[j + 1], b[j + 1], b[j]]) { at.push(...p); uv.push(p[0] * 4, p[1] * 2); }
      if (side > 0) index.push(from, from + 2, from + 1, from, from + 3, from + 2);
      else index.push(from, from + 1, from + 2, from, from + 2, from + 3);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** how a forged sword is made (m): its blade, and its hilt over it */
export const SWORD = { blade: 0.8, half: 0.027, thick: 0.011, guard: 0.095, grip: 0.125 };

/** A finished sword laid into `b`, its guard's middle at the frame's origin, its point down, its hilt the `k`th of hilts.ts. */
export function laySword(b: Batch, k: number): void {
  b.put(bladeGeometry(SWORD.blade, SWORD.half, SWORD.thick), 0, -0.012, 0, BRIGHT);
  hiltOf(k)(b);
}

/** Rivets round a hoop: `n` of them at each of `ys`, `r` out from (x, z). */
function nailed(m: Batch, x: number, z: number, r: number, ys: readonly number[], n: number, tint: number): void {
  for (const y of ys) for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    m.put(shapes.sphere(0.0078, 6, 4), x + Math.sin(a) * r, y, z + Math.cos(a) * r, tint, [0, a, 0], [1, 1, 0.6]);
  }
}

/** the way his hammer lies between blows, its handle's way (across the anvil's near edge), and the fork that holds it up
 *  (from the anvil's middle, m; `high` over the floor): from Kenneth, "Fix floating hammer", its handle out over nothing */
export const HAMMER_LIES = { x: Math.sin(0.355), z: Math.cos(0.355) };
export const HAMMER_FORK = { x: -0.17, z: -0.195, across: [HAMMER_LIES.z, -HAMMER_LIES.x], high: ANVIL.top + 0.0125 } as const;

/** The anvil, a London pattern's: feet, waist, face, its step, horn and heel, on an oak stump bound in iron. */
function layAnvil(t: Trays): void {
  const { x, z, top } = ANVIL, foot = 0.5;
  const rng = mulberry(4701);
  // End the bark at the rim of the sawn top. A full disc underneath flickers near the edge.
  const cutRadius = 0.3;
  t.wood.turned([[0.36, 0], [0.335, 0.06], [0.325, 0.3], [0.33, foot - 0.02], [0.315, foot], [cutRadius, foot]], x, 0, z, 0x7c5a40, 14);
  t.wood.turned([[cutRadius, 0], [0.2, 0.004], [0.001, 0.004]], x, foot, z, 0xa98560, 14);
  for (const y of [0.09, 0.42]) t.metal.turned([[0.335, -0.022], [0.345, -0.018], [0.345, 0.018], [0.335, 0.022]], x, y, z, BLACK, 18);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.6;
    t.metal.hewn(0.045, 0.05, 0.02, x + Math.sin(a) * 0.35, 0.42, z + Math.cos(a) * 0.35, { edge: 0.006, tint: IRON[1], turn: [0, a, 0] });
  }
  nailed(t.metal, x, z, 0.347, [0.09, 0.42], 9, IRON[2]);
  const m = t.metal;
  // the body, one casting: its feet spread, their edges hollowed, a narrow waist, out again under the face
  const body: readonly (readonly [number, number, number])[] = [
    [foot, 0.19, 0.138], [foot + 0.03, 0.192, 0.14], [foot + 0.042, 0.182, 0.13], [foot + 0.062, 0.146, 0.1], [foot + 0.095, 0.116, 0.074], [foot + 0.135, 0.104, 0.063],
    [foot + 0.175, 0.106, 0.061], [foot + 0.21, 0.126, 0.063], [foot + 0.238, 0.168, 0.067], [foot + 0.262, 0.208, 0.07], [foot + 0.28, 0.222, 0.071], [top - 0.014, 0.224, 0.071], [top - 0.004, 0.22, 0.068], [top - 0.004, 0.001, 0.001],
  ];
  const round = (a: number, w: number, d: number, square: number): [number, number] => {
    const s = Math.sin(a), c = Math.cos(a);
    return [w * Math.sign(s) * Math.abs(s) ** (2 / square), d * Math.sign(c) * Math.abs(c) ** (2 / square)];
  };
  m.drape(body.map(([y, w, d]) => Array.from({ length: 41 }, (_, q) => {
    const a = (q / 40) * Math.PI * 2, [px, pz] = round(a, w, d, 7), low = Math.max(0, 1 - (y - foot) / 0.05);
    // (each foot's side cut in an arch between its corners)
    return [x + 0.03 * clamp((y - foot) / 0.2, 0, 1) + px * (1 - 0.1 * low * Math.cos((pz / d) * 1.5)), y, z + pz * (1 - 0.16 * low * Math.cos((px / w) * 1.5))];
  })), 0x323339);
  // the face, a plate of steel shut onto it, bright from the hammer, its edges worn and nicked
  m.stand(.445, .024, .147, x + .03, top - .024, z, { edge: .004, tint: 0x747983 });
  // A narrow weld line separates the dressed face from the blackened cheeks.
  for (const side of [-1, 1]) {
    m.hewn(.418, .004, .003, x + .03, top - .024, z + side * .071, { edge: .001, tint: 0x242227 });
    for (let i = 0; i < 12; ++i) {
      const w = .002 + rng() * .005;
      m.hewn(w, w * .72, .002, x - .155 + .37 * rng(), top - .004 - rng() * .01, z + side * .073,
        { edge: .0006, tint: i % 3 ? 0x50525b : STEEL, turn: [0, 0, rng()] });
    }
  }
  // A single forged shoulder runs out of the waist, over the cutting step and
  // into the horn. The former square spacer left a lip sticking out below it.
  const horn = [
    // distance from centre, depth below face, vertical radius, half width, squareness
    [.115, .098, .076, .061, 5], [.171, .092, .074, .066, 6], [.195, .087, .067, .064, 6],
    [.205, .086, .060, .063, 5], [.239, .081, .055, .061, 4], [.267, .079, .053, .058, 2.5],
    [.32, .074, .048, .051, 2], [.391, .067, .039, .041, 2], [.464, .059, .027, .029, 2],
    [.53, .05, .014, .016, 2], [.556, .046, .008, .008, 2], [.562, .045, .001, .001, 2],
  ];
  m.drape(horn.map(([along, drop, height, width, square]) => {
    return Array.from({ length: 19 }, (_, q): [number, number, number] => {
      const [across, up] = round(q * Math.PI / 9, width, height, square);
      return [x - along, top - drop + up, z - across];
    });
  }), 0x575b62);
  // Dark sockets flush with the heel. Keep the working plane clear.
  m.stand(.029, .002, .029, x + .201, top - .0016, z + .01, { edge: .0005, tint: 0x161518 });
  m.put(shapes.cylinder(.008, .008, .003, 10), x + .165, top - .001, z - .035, 0x17161a);
  // A small struck lozenge on each cheek.
  for (const s of [-1, 1]) {
    for (const [size, depth, tint] of [[.029, .071, 0x19191c], [.021, .072, 0x505159], [.01, .073, 0x242328]])
      m.hewn(size, size, .002, x + .03, top - .065, z + s * depth, { edge: .0005, tint, turn: [0, 0, Math.PI / 4] });
  }
  // Four clamping dogs bedded on the foot casting with a bolt through each heel.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const bx = x + sx * .226, bz = z + sz * .092;
    m.stand(.046, .043, .043, bx, foot, bz, { edge: .004, tint: 0x262322 });
    m.hewn(.091, .015, .043, x + sx * .204, foot + .049, bz, { edge: .003, tint: 0x484141 });
    m.put(shapes.cylinder(.014, .015, .012, 6), bx, foot + .062, bz, 0x655c52);
  }
  // the stump: rings and splits in its top, a strap round it with his punches and chisels stood in it
  for (const r of [0.09, 0.15, 0.21, 0.262]) t.wood.put(shapes.torus(r, 0.0028, 4, 26), x, foot + 0.0045, z, 0x7a5a3c, [Math.PI / 2, 0, 0]);
  for (let k = 0; k < 5; k++) { const a = k * 1.31 + 0.4; t.wood.hewn(0.13, 0.003, 0.007, x + Math.sin(a) * 0.23, foot + 0.005, z + Math.cos(a) * 0.23, { edge: 0.001, tint: 0x3a2818, turn: [0, a + Math.PI / 2, 0] }); }
  t.hide.turned([[0.337, -0.03], [0.349, -0.026], [0.349, 0.026], [0.337, 0.03]], x, 0.27, z, LEATHER_DARK, 26);
  for (let k = 0; k < 6; k++) {
    const a = 0.25 + k * 0.17, r = 0.361, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, long = 0.1 + (k % 3) * 0.018;
    m.rod([px, 0.2, pz], [px, 0.24 + long, pz], 0.0085, IRON[k % 3], 0.0095, 8);
    m.put(shapes.cylinder(0.0135, 0.0105, 0.012, 8), px, 0.246 + long, pz, STEEL);
    m.hewn(0.02, 0.05, 0.006, px, 0.185, pz, { edge: 0.002, tint: STEEL, turn: [0, a, 0] });
    t.hide.hewn(0.036, 0.056, 0.03, px, 0.27, pz, { edge: 0.009, tint: LEATHER_DARK, turn: [0, a, 0] });
  }
  // the hammer's rest: a rod up from the stump, forked under its handle, the head lying on the steel (HAMMER_REST)
  const { x: hx, z: hz, across, high } = HAMMER_FORK, [ox, oz] = across.map((v) => v * 0.0235);
  m.rod([x + hx, foot - 0.01, z + hz], [x + hx, high - 0.028, z + hz], 0.0085, BLACK, 0.0075, 8);
  m.turned([[0.024, 0], [0.02, 0.008], [0.0095, 0.014]], x + hx, foot, z + hz, IRON[2], 10);
  for (const s of [-1, 1]) {
    m.rod([x + hx, high - 0.03, z + hz], [x + hx + s * ox, high - 0.006, z + hz + s * oz], 0.0072, IRON[1], 0.0066, 7);
    m.rod([x + hx + s * ox, high - 0.008, z + hz + s * oz], [x + hx + s * ox * 1.12, high + 0.032, z + hz + s * oz * 1.12], 0.0066, IRON[1], 0.005, 7);
    m.put(shapes.sphere(0.0075, 7, 5), x + hx + s * ox * 1.12, high + 0.034, z + hz + s * oz * 1.12, IRON[2]);
  }
  m.rod([x + hx - ox, high - 0.006, z + hz - oz], [x + hx + ox, high - 0.006, z + hz + oz], 0.006, IRON[1], 0.006, 7);
  // scale fallen round the stump
  for (let k = 0; k < 26; k++) {
    const a = rng() * Math.PI * 2, r = 0.4 + rng() * 0.5;
    m.hewn(0.018 + rng() * 0.02, 0.004, 0.012 + rng() * 0.012, x + Math.sin(a) * r, 0.042, z + Math.cos(a) * r, { edge: 0.002, tint: 0x2a2526, turn: [0, a * 3, 0] });
  }
}

/** The quench tub: staves, two hoops, a dark water standing in it (`water`, a mesh of its own). */
function layTub(t: Trays): void {
  const { x, z, r, high, water } = QUENCH, rng = mulberry(4702), staves = 14;
  for (let k = 0; k < staves; k++) {
    const a = (k / staves) * Math.PI * 2, wide = 2 * Math.PI * r / staves;
    t.wood.stand(wide * 1.04, high + (rng() - 0.5) * 0.012, 0.034, x + Math.sin(a) * r, 0.02, z + Math.cos(a) * r,
      { edge: 0.007, tint: drawn(rng, OAK), turn: [0, a, 0], grain: 'y', top: [1.05, 1] });
  }
  t.wood.put(shapes.cylinder(r - 0.01, r - 0.01, 0.03, 14), x, water - 0.06, z, 0x1c1a18);
  for (const y of [0.14, 0.4, 0.64]) t.metal.turned([[r + 0.02, -0.022], [r + 0.027, -0.018], [r + 0.027, 0.018], [r + 0.02, 0.022]], x, y, z, IRON[1], 22);
  nailed(t.metal, x, z, r + 0.028, [0.14, 0.4, 0.64], 7, IRON[2]);
  // a rope handle either side, through two staves stood taller
  for (const s of [-1, 1]) {
    const a = s * Math.PI / 2 + 0.35, px = x + Math.sin(a) * (r + 0.03), pz = z + Math.cos(a) * (r + 0.03);
    t.hide.put(shapes.torus(0.07, 0.011, 7, 18, Math.PI), px, 0.55, pz, 0xa08455, [Math.PI, a, 0]);
    for (const q of [-1, 1]) t.hide.put(shapes.sphere(0.019, 8, 6), px + Math.cos(a) * q * 0.07, 0.555, pz - Math.sin(a) * q * 0.07, 0x8d7348);
  }
  // his second tongs stood in the water, their reins over the rim
  t.metal.within(x - 0.17, 0.98, z + 0.2, [0.32, 0.5, 0.42], () => layTongs(t.metal, [0, 0, 0], 0.62));
  // a ladle hung over its rim
  t.metal.rod([x + r + 0.01, high + 0.05, z + 0.08], [x + r + 0.05, high - 0.3, z + 0.1], 0.007, IRON[2]);
  t.metal.put(shapes.sphere(0.05, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), x + r + 0.055, high - 0.3, z + 0.1, IRON[2]);
}

/** The grindstone's frame: two trestles, its trough of water under it, its treadle, a seat board. */
function layGrindstone(t: Trays): void {
  const { x, z, axle, r } = GRINDSTONE, rng = mulberry(4703);
  for (const s of [-1, 1]) {
    const px = x + s * 0.19;
    t.wood.beam([px, 0.02, z - 0.34], [px, axle + 0.05, z - 0.04], 0.07, 0.085, { edge: 0.012, tint: drawn(rng, OAK) });
    t.wood.beam([px, 0.02, z + 0.34], [px, axle + 0.05, z + 0.04], 0.07, 0.085, { edge: 0.012, tint: drawn(rng, OAK) });
    t.wood.hewn(0.075, 0.09, 0.5, px, 0.3, z, { edge: 0.012, tint: drawn(rng, OAK), grain: 'z' });
    t.wood.hewn(0.09, 0.12, 0.2, px, axle, z, { edge: 0.016, tint: drawn(rng, OAK), grain: 'z' });
    t.metal.put(shapes.cylinder(0.032, 0.032, 0.02, 12), px + s * 0.052, axle, z, BRASS, [0, 0, Math.PI / 2]);
  }
  for (const dz of [-0.24, 0.24]) t.wood.hewn(0.46, 0.07, 0.07, x, 0.3, z + dz, { edge: 0.012, tint: drawn(rng, OAK), grain: 'x' });
  // the trough under the wheel, its water touching it
  const y = axle - r - 0.09;
  t.wood.stand(0.24, 0.03, 0.42, x, y, z, { tint: OAK[1], grain: 'z' });
  for (const s of [-1, 1]) {
    t.wood.stand(0.03, 0.17, 0.44, x + s * 0.115, y, z, { edge: 0.006, tint: OAK[0], grain: 'z' });
    t.wood.stand(0.2, 0.17, 0.03, x, y, z + s * 0.205, { edge: 0.006, tint: OAK[2], grain: 'x' });
  }
  t.stone.stand(0.2, 0.01, 0.38, x, y + 0.13, z, { edge: 0.001, tint: 0x20262a });
  // iron straps over the axle's blocks, bolted; a pail hung over the wheel, its spout dripping on the stone
  for (const s of [-1, 1]) {
    const px = x + s * 0.19;
    t.metal.hewn(0.098, 0.012, 0.05, px, axle + 0.064, z, { edge: 0.004, tint: BLACK });
    for (const q of [-1, 1]) t.metal.hewn(0.098, 0.11, 0.01, px, axle + 0.01, z + q * 0.104, { edge: 0.004, tint: BLACK });
    t.metal.studs([[px + s * 0.047, 0.3, z - 0.18], [px + s * 0.047, 0.3, z + 0.18], [px + s * 0.05, axle + 0.03, z - 0.07], [px + s * 0.05, axle + 0.03, z + 0.07]], [s, 0, 0], 0.013, IRON[2]);
  }
  t.metal.rod([x + 0.19, axle + 0.06, z + 0.12], [x + 0.19, axle + r + 0.34, z + 0.12], 0.011, BLACK);
  t.metal.rod([x + 0.2, axle + r + 0.33, z + 0.12], [x - 0.02, axle + r + 0.33, z + 0.12], 0.009, BLACK);
  t.metal.rod([x, axle + r + 0.33, z + 0.12], [x, axle + r + 0.22, z + 0.12], 0.005, BLACK);
  t.metal.turned([[0.001, 0], [0.05, 0], [0.062, 0.1], [0.066, 0.104], [0.058, 0.1], [0.047, 0.012]], x, axle + r + 0.1, z + 0.12, COPPER, 16);
  t.metal.put(shapes.torus(0.06, 0.004, 5, 16, Math.PI), x, axle + r + 0.2, z + 0.12, BLACK);
  t.metal.rod([x, axle + r + 0.115, z + 0.075], [x, axle + r + 0.085, z + 0.02], 0.007, COPPER, 0.0045);
  // the treadle, down by the smith's foot, and the rod up to the crank
  t.wood.hewn(0.42, 0.03, 0.14, x + 0.02, 0.1, z - 0.44, { edge: 0.008, tint: PALE[1], grain: 'x', turn: [0.12, 0, 0] });
}

/** The bench under the roof's east side: a thick top on trestles, its shelf, a leg vice, and the work laid out on it. */
function layBench(t: Trays): void {
  const { x, z, high, long, deep } = BENCH, rng = mulberry(4704), m = t.metal, w = t.wood;
  for (const k of [-1, 0, 1]) w.stand(deep / 3 - 0.006, 0.075, long, x + k * deep / 3, high - 0.075, z + (rng() - 0.5) * 0.02, { edge: 0.01, rough: 0.003, tint: drawn(rng, PALE), grain: 'z' });
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) w.stand(0.09, high - 0.08, 0.09, x + sx * (deep / 2 - 0.07), 0.02, z + sz * (long / 2 - 0.13), { edge: 0.012, tint: drawn(rng, OAK), grain: 'y' });
    w.hewn(deep - 0.12, 0.09, 0.06, x, high - 0.13, z + sz * (long / 2 - 0.13), { edge: 0.01, tint: drawn(rng, OAK), grain: 'x' });
  }
  w.stand(deep - 0.1, 0.03, long - 0.24, x, 0.26, z, { edge: 0.006, tint: PALE[1], grain: 'z' });
  // under it: bar stock, a keg of nails, a folded hide
  for (let k = 0; k < 7; k++) m.hewn(0.028, 0.028, 1.1 + rng() * 0.2, x - 0.2 + (k % 4) * 0.045, 0.305 + (k > 3 ? 0.03 : 0), z - 0.1 + rng() * 0.05, { edge: 0.004, tint: IRON[k % 3] });
  w.turned([[0.001, 0.02], [0.1, 0.02], [0.118, 0.12], [0.1, 0.23], [0.09, 0.23], [0.088, 0.19], [0.001, 0.19]], x + 0.1, 0.28, z + 0.5, OAK[2], 14);
  for (const y of [0.33, 0.47]) m.turned([[0.112, -0.01], [0.117, 0], [0.112, 0.01]], x + 0.1, y, z + 0.5, BLACK, 16);
  for (let k = 0; k < 12; k++) m.rod([x + 0.05 + rng() * 0.1, 0.47, z + 0.45 + rng() * 0.1], [x + 0.03 + rng() * 0.14, 0.51 + rng() * 0.02, z + 0.43 + rng() * 0.14], 0.004, IRON[2], 0.004, 4);
  // the leg vice at the near end
  const vz = z + long / 2 - 0.3, vx = x - deep / 2 - 0.05;
  m.stand(0.045, high - 0.02, 0.05, vx, 0.03, vz, { edge: 0.008, tint: IRON[1] });
  m.stand(0.05, 0.13, 0.13, vx + 0.005, high - 0.02, vz, { edge: 0.012, tint: IRON[0], top: [1.2, 1] });
  m.stand(0.05, 0.13, 0.13, vx - 0.075, high - 0.02, vz, { edge: 0.012, tint: IRON[0], top: [1.2, 1] });
  m.stand(0.045, 0.5, 0.05, vx - 0.07, high - 0.5, vz, { edge: 0.01, tint: IRON[1], turn: [0, 0, 0.09] });
  m.rod([vx - 0.2, high - 0.07, vz], [vx + 0.02, high - 0.07, vz], 0.015, IRON[2]);
  m.rod([vx - 0.19, high - 0.15, vz - 0.09], [vx - 0.19, high + 0.02, vz + 0.09], 0.008, STEEL);
  // two notched blocks the blade lies on while its hilt goes on, higher than his knuckles
  for (const dz of [0.075, -0.4]) {
    const tall = BENCH.blocks - 0.007;
    w.stand(0.12, tall, 0.05, x - 0.14, high, z + dz, { edge: 0.007, tint: OAK[0], grain: 'x' });
    for (const s of [-1, 1]) w.stand(0.034, 0.02, 0.05, x - 0.14 + s * 0.043, high + tall - 0.004, z + dz, { edge: 0.006, tint: OAK[2], grain: 'x' });
  }
  // a rack along its back: chisels and files stood in it by their size, bolts through the legs' heads
  w.stand(0.05, 0.05, 0.62, x + deep / 2 - 0.035, high, z - 0.5, { edge: 0.007, tint: DARK, grain: 'z' });
  // (each its own: a handle of another turning, wood and height, no row of the same one)
  const turnings: readonly (readonly (readonly [number, number])[])[] = [
    [[0.006, 0], [0.012, 0.012], [0.0135, 0.05], [0.0105, 0.07], [0.0125, 0.082], [0.001, 0.088]],
    [[0.007, 0], [0.0145, 0.02], [0.0155, 0.044], [0.0125, 0.062], [0.001, 0.07]],
    [[0.008, 0], [0.0105, 0.01], [0.0095, 0.066], [0.0125, 0.088], [0.0125, 0.104], [0.001, 0.108]],
    [[0.007, 0], [0.011, 0.01], [0.0085, 0.024], [0.0135, 0.052], [0.0165, 0.07], [0.0105, 0.084], [0.001, 0.087]],
  ];
  const row = [[0, PALE[0], 0.012], [2, 0x3a2a20, 0.034], [1, HIDE_RED, 0], [3, 0xc09a6c, 0.02], [2, OAK[1], 0.006], [0, 0x5a6a4a, 0.04], [3, 0x4a3426, 0.0], [1, PALE[1], 0.026]] as const;
  row.forEach(([shape, tint, up], k) => {
    const pz = z - 0.76 + k * 0.074 + 0.006 * Math.sin(k * 5.1), px = x + deep / 2 - 0.035, tall = 0.095 + up;
    w.turned(turnings[shape], px, high + tall - 0.02, pz, tint, 9);
    m.turned([[0.0125, 0], [0.0125, shape === 1 ? 0.018 : 0.01]], px, high + tall - 0.024, pz, [BRASS, IRON[0], STEEL, COPPER][(k * 3) % 4], 9);
    m.stand(k % 3 === 1 ? 0.02 : 0.012, tall - 0.04, k % 3 === 2 ? 0.02 : 0.009, px, high + 0.03, pz, { edge: 0.002, tint: k % 2 ? STEEL : IRON[2] });
  });
  for (const sz of [-1, 1]) m.studs([-1, 1].map((s) => [x + s * (deep / 2 - 0.07), high - 0.13, z + sz * (long / 2 - 0.13) + sz * 0.047] as const), [0, 0, 1], 0.014, BLACK);
  m.studs([-1, 0, 1].flatMap((k) => [-1, 1].map((sz) => [x + (k * deep) / 3, high + 0.001, z + sz * (long / 2 - 0.13)] as const)), [0, 1, 0], 0.012, BLACK);
  // a hide with his gravers rolled in it, and a pair of dividers
  t.hide.stand(0.17, 0.006, 0.24, x + 0.05, high, z + 0.33, { edge: 0.002, tint: LEATHER_DARK, turn: [0, -0.15, 0] });
  t.hide.put(shapes.cylinder(0.02, 0.02, 0.17, 12), x + 0.03, high + 0.02, z + 0.46, 0x5b3a26, [0, -0.15, Math.PI / 2]);
  for (let k = 0; k < 5; k++) m.rod([x - 0.01 + k * 0.03, high + 0.011, z + 0.25], [x - 0.02 + k * 0.03, high + 0.011, z + 0.38], 0.0045, k % 2 ? STEEL : BRASS, 0.002, 6);
  for (const s of [-1, 1]) m.rod([x - 0.2, high + 0.008, z + 0.62], [x - 0.2 + s * 0.035, high + 0.006, z + 0.48], 0.005, STEEL, 0.0015, 6);
  m.put(shapes.cylinder(0.011, 0.011, 0.012, 10), x - 0.2, high + 0.008, z + 0.62, BRASS);
  // on it: hammers, a file, a dagger in the making, brass for hilts, a mug, a whetstone
  const lie = (dx: number, dz: number, yaw: number, lay: () => void): void => t.metal.within(x + dx, high, z + dz, [0, yaw, 0], lay);
  lie(0.12, -0.55, 0.5, () => { m.hewn(0.13, 0.05, 0.05, 0, 0.026, 0, { edge: 0.01, tint: IRON[2] }); });
  w.within(x + 0.12, high, z - 0.55, [0, 0.5, 0], () => { w.hewn(0.03, 0.024, 0.34, 0, 0.026, 0.15, { edge: 0.008, tint: PALE[0], grain: 'z' }); });
  lie(-0.05, -0.2, 1.2, () => { m.put(bladeGeometry(0.3, 0.02, 0.009), 0, 0.007, 0, BRIGHT, [Math.PI / 2, 0, 0]); m.hewn(0.022, 0.006, 0.1, 0, 0.006, 0.045, { edge: 0.002, tint: STEEL }); });
  // (guards rough from the fire, one of each metal, and pommels; and hilts done, waiting for their blades)
  lie(0.2, 0.1, 0.2, () => { for (let k = 0; k < 3; k++) m.hewn(0.17 - k * 0.012, 0.02 - k * 0.002, 0.026, 0, 0.01 + k * 0.019, 0.01 * k, { edge: 0.005, tint: [BRASS, STEEL, COPPER][k], turn: [0, k * 0.4, 0] }); });
  m.put(shapes.cylinder(0.024, 0.024, 0.018, 12), x + 0.23, high + 0.009, z + 0.205, BRASS);
  m.put(shapes.sphere(0.019, 12, 9), x + 0.17, high + 0.0185, z + 0.225, STEEL);
  m.turned([[0.012, 0], [0.021, 0.012], [0.021, 0.026], [0.012, 0.037], [0.001, 0.038]], x + 0.225, high, z + 0.27, BLACK, 8);
  for (const [dx, dz, yaw, k] of [[0.02, -0.07, 0.5, 3], [0.19, -0.1, 0.15, 4], [0.0, 0.16, 1.9, 1]] as const) {
    m.within(x + dx, high + 0.0235, z + dz, [0, yaw, 0], () => m.within(0, 0, 0, [Math.PI / 2, 0, 0], () => hiltOf(k)(m)));
  }
  t.stone.stand(0.06, 0.03, 0.2, x - 0.14, high, z + 0.1, { edge: 0.008, tint: 0x77736c, turn: [0, 0.3, 0] });
  w.turned([[0.001, 0.01], [0.04, 0], [0.045, 0.1], [0.038, 0.1], [0.036, 0.02], [0.001, 0.02]], x + 0.2, high, z + 0.55, OAK[0], 12);
  m.put(shapes.torus(0.03, 0.006, 6, 12), x + 0.2, high + 0.055, z + 0.505, BLACK, [0, Math.PI / 2, 0]);
}

/** The coal: a bin of boards filled in a slope, lumps spilt at its foot. */
function layCoal(t: Trays): void {
  const { x, z, half: [hx, hz], high } = COAL, rng = mulberry(4705);
  const front = z + hz;
  for (let k = 0; k < 3; k++) t.wood.stand(hx * 2, high / 3 - 0.006, 0.05, x, k * high / 3 + 0.02, front, { edge: 0.008, rough: 0.004, tint: drawn(rng, OAK), grain: 'x' });
  for (const s of [-1, 1]) t.wood.stand(0.08, high + 0.08, 0.09, x + s * (hx - 0.06), 0.02, front + 0.05, { edge: 0.012, tint: DARK, grain: 'y' });
  // irons bent round its corners, and his rake leant in the heap
  for (const s of [-1, 1]) for (const y of [0.13, high - 0.06]) {
    t.metal.hewn(0.2, 0.032, 0.008, x + s * (hx - 0.1), y, front + 0.03, { edge: 0.002, tint: BLACK });
    t.metal.studs([0.03, 0.11, 0.17].map((d) => [x + s * (hx - d), y, front + 0.034] as const), [0, 0, 1], 0.0085, IRON[2]);
  }
  t.wood.rod([x - 0.3, 0.5, z + 0.1], [x - 0.42, 1.42, z - 0.62], 0.015, PALE[0]);
  t.metal.hewn(0.2, 0.035, 0.014, x - 0.297, 0.5, z + 0.115, { edge: 0.004, tint: IRON[1], turn: [0.5, 0, 0.1] });
  const lump = (px: number, py: number, pz: number, size: number): void => {
    const g = shapes.dodecahedron(size, 0);
    t.stone.put(g, px, py, pz, drawn(rng, [0x26262a, 0x2e2e34, 0x1c1c20], 0.2), [rng() * 6, rng() * 6, rng() * 6], [1 + rng() * 0.4, 0.7 + rng() * 0.3, 1]);
  };
  // the heap's own slope under the lumps, so no floor shows between them
  t.stone.hewn(hx * 2 - 0.02, 0.5, hz * 2 - 0.05, x, 0.2, z - 0.02, { edge: 0.05, tint: 0x18181b, turn: [0.22, 0, 0] });
  for (let k = 0; k < 90; k++) {
    const u = rng() * 2 - 1, v = rng() * 2 - 1;
    lump(x + u * (hx - 0.07), 0.45 - v * 0.14 - Math.abs(u) * 0.05 + rng() * 0.03, z + v * (hz - 0.09), 0.045 + rng() * 0.04);
  }
  for (let k = 0; k < 9; k++) lump(x + (rng() - 0.3) * 0.9, 0.055, front + 0.14 + rng() * 0.3, 0.025 + rng() * 0.03);
}

/** The rack of finished swords: two carved posts on skids, a rail of pegs each guard rests on, a board under the points. */
function layRack(t: Trays): void {
  const { half, rail, slots, gap } = SWORD_RACK, rng = mulberry(4706), w = t.wood;
  for (const s of [-1, 1]) {
    w.stand(0.11, rail + 0.16, 0.11, s * half, 0.08, 0, { edge: 0.018, tint: drawn(rng, OAK), grain: 'y' });
    w.stand(0.13, 0.1, 0.62, s * half, 0, 0.02, { edge: 0.02, tint: DARK, grain: 'z', top: [1, 0.86] });
    w.beam([s * half, 0.1, -0.24], [s * half, 0.62, -0.02], 0.06, 0.06, { edge: 0.01, tint: DARK });
    w.hewn(0.15, 0.05, 0.15, s * half, rail + 0.26, 0, { edge: 0.02, tint: DARK, top: [0.7, 0.7] });
    t.metal.put(shapes.sphere(0.035, 10, 8), s * half, rail + 0.31, 0, BRASS);
  }
  for (const s of [-1, 1]) for (const y of [0.24, rail - 0.03]) {
    t.metal.hewn(0.122, 0.03, 0.122, s * half, y, 0, { edge: 0.004, tint: BLACK });
    t.metal.studs([[s * half - 0.03, y, 0.062], [s * half + 0.03, y, 0.062]], [0, 0, 1], 0.009, IRON[2]);
  }
  // the rail behind them, and two iron pegs out from it for each: a guard rests over its pair, the blade hung between
  w.hewn(half * 2 + 0.24, 0.1, 0.05, 0, rail - 0.03, -0.062, { edge: 0.01, tint: OAK[2], grain: 'x' });
  for (let k = 0; k < slots; k++) {
    for (const s of [-1, 1]) {
      const u = (k - (slots - 1) / 2) * gap + s * 0.056;
      t.metal.rod([u, rail - 0.026, -0.05], [u, rail - 0.022, 0.05], 0.009, IRON[1]);
      t.metal.put(shapes.sphere(0.013, 7, 5), u, rail - 0.018, 0.052, IRON[2]);
    }
  }
  w.hewn(half * 2, 0.12, 0.035, 0, 0.42, -0.05, { edge: 0.008, tint: OAK[0], grain: 'x' });
  w.hewn(half * 2 + 0.1, 0.05, 0.24, 0, 0.24, 0.02, { edge: 0.01, tint: OAK[1], grain: 'x' });
}

/** The bars waiting to be forged: a crate by the hearth, black bars stood in it leaning every way. */
function layStock(t: Trays): void {
  const { x, z, half, high } = STOCK, rng = mulberry(4721);
  for (const s of [-1, 1]) {
    t.wood.stand(half * 2, high, 0.03, x, 0.02, z + s * half, { edge: 0.008, tint: drawn(rng, OAK), grain: 'x' });
    t.wood.stand(0.03, high, half * 2 - 0.03, x + s * (half - 0.015), 0.02, z, { edge: 0.008, tint: drawn(rng, OAK), grain: 'z' });
  }
  t.metal.stand(half * 2 + 0.02, 0.03, half * 2 + 0.05, x, high * 0.62, z, { edge: 0.006, tint: BLACK });
  for (let k = 0; k < 7; k++) {
    const a = k * 2.4, r = 0.04 + 0.05 * rng(), tall = 0.66 + rng() * 0.26;
    const fx = x + Math.sin(a) * r * 0.5, fz = z + Math.cos(a) * r * 0.5;
    t.metal.beam([fx, 0.04, fz], [fx + Math.sin(a) * r, tall, fz + Math.cos(a) * r], 0.03, 0.012, { edge: 0.003, tint: IRON[k % 2] });
  }
}

/** What hangs on the back wall and stands along it: a round shield, crossed axes, a row of tongs and hammers, horseshoes,
 *  a helm on a peg, spear shafts in the corner. */
function layWares(t: Trays): void {
  const wall = FRAME.back + 0.12, rng = mulberry(4707), m = t.metal, w = t.wood;
  // the shield, its boards, rim and boss, over crossed axes
  const sx = 2.1, sy = 2.38;
  for (const s of [-1, 1]) {
    w.within(sx, sy, wall + 0.02, [0, 0, s * 0.72], () => { w.hewn(0.034, 1.25, 0.03, 0, 0, 0, { edge: 0.01, tint: PALE[0], grain: 'y' }); });
    m.within(sx, sy, wall + 0.02, [0, 0, s * 0.72], () => {
      m.hewn(0.17, 0.12, 0.022, s * -0.09, 0.52, 0, { edge: 0.006, tint: STEEL, top: [1, 1] });
      m.hewn(0.05, 0.24, 0.018, s * -0.185, 0.52, 0, { edge: 0.008, tint: BRIGHT });
      m.stand(0.05, 0.05, 0.045, 0, -0.66, 0, { edge: 0.012, tint: IRON[1] });
    });
  }
  for (let k = 0; k < 7; k++) {
    const u = (k - 3) * 0.093, tall = 2 * Math.sqrt(Math.max(0.01, 0.34 ** 2 - u * u));
    w.hewn(0.09, tall, 0.03, sx + u, sy, wall + 0.075, { edge: 0.005, tint: k % 2 ? HIDE_RED : 0x7a3a2a, grain: 'y' });
  }
  m.put(shapes.torus(0.345, 0.02, 7, 32), sx, sy, wall + 0.075, IRON[2]);
  m.put(shapes.sphere(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), sx, sy, wall + 0.085, STEEL, [Math.PI / 2, 0, 0], [1, 0.8, 1]);
  m.put(shapes.torus(0.105, 0.012, 6, 20), sx, sy, wall + 0.092, BRASS);
  for (let k = 0; k < 8; k++) m.put(shapes.sphere(0.012, 6, 4), sx + Math.sin(k * Math.PI / 4) * 0.27, sy + Math.cos(k * Math.PI / 4) * 0.27, wall + 0.09, BRASS);
  // the row under it: tongs and hammers on pegs
  const rail = 1.72;
  w.hewn(2.1, 0.08, 0.05, 2.0, rail + 0.03, wall, { edge: 0.01, tint: DARK, grain: 'x' });
  for (let k = 0; k < 8; k++) {
    const px = 1.1 + k * 0.255;
    w.hewn(0.02, 0.02, 0.09, px, rail + 0.03, wall + 0.05, { edge: 0.004, tint: PALE[1] });
    if (k % 3 === 2) {
      w.hewn(0.028, 0.36, 0.024, px, rail - 0.2, wall + 0.07, { edge: 0.008, tint: PALE[k % 2], grain: 'y' });
      m.hewn(0.12 + rng() * 0.04, 0.055, 0.05, px, rail + 0.0, wall + 0.07, { edge: 0.01, tint: IRON[2] });
    } else {
      layTongs(m, [px, rail + 0.02, wall + 0.075], 0.4 + rng() * 0.12);
    }
  }
  // horseshoes over the bench's end, a helm on a post's peg
  for (let k = 0; k < 3; k++) m.put(shapes.torus(0.055, 0.012, 5, 14, Math.PI * 1.45), 1.02 + (k % 2) * 0.17, 2.55 - k * 0.2, wall + 0.03, IRON[2], [0, 0, -Math.PI * 0.225 + (rng() - 0.5) * 0.2]);
  m.within(FRAME.postX - 0.02, 1.86, FRAME.front - 0.2, [0.1, 0.35, 0], () => {
    m.put(shapes.sphere(0.13, 16, 9, 0, Math.PI * 2, 0, Math.PI / 2), 0, 0, 0, STEEL, [0, 0, 0], [1, 1.15, 1.12]);
    m.put(shapes.torus(0.133, 0.011, 6, 22), 0, 0, 0, BRASS, [Math.PI / 2, 0, 0], [1, 1.12, 1]);
    m.hewn(0.026, 0.13, 0.012, 0, -0.045, -0.15, { edge: 0.004, tint: BRASS });
  });
  // shafts and blanks stood in the corner
  for (let k = 0; k < 6; k++) w.rod([2.78 - k * 0.055, 0.03, wall + 0.14 + (k % 2) * 0.05], [2.9 - k * 0.05, 1.8 + rng() * 0.3, wall + 0.03], 0.016, drawn(rng, PALE));
}

/** A pair of tongs hung by its reins' ends at `at`, `long` from there to its bit, jaws down. */
function layTongs(m: Batch, at: readonly [number, number, number], long: number): void {
  const [x, y, z] = at, joint = y - long * 0.72;
  for (const s of [-1, 1]) {
    m.rod([x + s * 0.035, y, z], [x + s * 0.012, joint, z], 0.0065, IRON[1], 0.0075, 5);
    m.rod([x - s * 0.004, joint, z], [x - s * 0.03, joint - long * 0.12, z], 0.009, IRON[2], 0.008, 5);
    m.rod([x - s * 0.03, joint - long * 0.12, z], [x - s * 0.006, joint - long * 0.28, z], 0.008, IRON[2], 0.006, 5);
  }
  m.put(shapes.cylinder(0.013, 0.013, 0.022, 8), x, joint, z, STEEL, [Math.PI / 2, 0, 0]);
}

/** The sign out on its iron arm from the east post: a round board, the anvil and hammer cut in brass on it. */
function laySign(t: Trays): void {
  const x = FRAME.postX + 0.62, z = FRAME.front + 0.05, y = 2.35, m = t.metal;
  m.rod([FRAME.postX + 0.1, 2.88, z], [x + 0.36, 2.88, z], 0.018, BLACK, 0.012);
  m.put(shapes.torus(0.17, 0.011, 6, 14, Math.PI / 2), FRAME.postX + 0.13, 2.7, z, BLACK, [0, 0, 0]);
  m.put(shapes.torus(0.035, 0.009, 6, 12, Math.PI * 1.6), x + 0.38, 2.915, z, BLACK, [0, 0, -1]);
  for (const s of [-1, 1]) m.rod([x + s * 0.17, 2.88, z], [x + s * 0.17, y + 0.26, z], 0.006, BLACK);
  t.wood.put(shapes.cylinder(0.31, 0.31, 0.05, 28), x, y, z, 0x5b3322, [Math.PI / 2, 0, 0]);
  m.put(shapes.torus(0.31, 0.022, 7, 32), x, y, z, IRON[1]);
  for (const s of [-1, 1]) m.within(x, y - 0.03, z + s * 0.032, [0, s < 0 ? Math.PI : 0, 0], () => {
    const g = 0.014;
    m.hewn(0.2, 0.045, g, 0.015, 0.0, 0, { edge: 0.004, tint: BRASS });
    m.put(shapes.cone(0.024, 0.1, 4), -0.13, 0.002, 0, BRASS, [0, 0, Math.PI / 2], [1, 1, 0.4]);
    m.hewn(0.09, 0.06, g, 0.015, -0.045, 0, { edge: 0.004, tint: BRASS });
    m.stand(0.17, 0.045, g, 0.015, -0.12, 0, { edge: 0.004, tint: BRASS, top: [0.62, 1] });
    m.within(0.03, 0.12, 0, [0, 0, 0.7], () => {
      m.hewn(0.024, 0.22, g, 0, -0.01, 0, { edge: 0.004, tint: COPPER });
      m.hewn(0.11, 0.05, g + 0.004, 0, 0.1, 0, { edge: 0.006, tint: BRASS });
    });
  });
}

/** What moves with the smith's work. */
export interface ForgeParts {
  /** the grindstone, turned about its axle (x) */
  wheel: Node;
  /** the bellows' upper leaf, hinged at its nozzle (rad about x: 0 shut), its hide drawn after it by `breathe` */
  breathe(open: number): void;
  /** the pull the smith's hand is on, down from the bellows' lever: where its handle is (the forge's frame), as the
   *  bellows stand */
  pull(out: Vec3): Vec3;
  /** how many swords hang in the rack, from its west end */
  hang(count: number): void;
  /** where a sword's guard hangs in slot `k` (the forge's frame), and the way it's turned (rad about y) */
  slot(k: number, out: Vec3): Vec3;
  /** the tub's water */
  water: Mesh;
}

/** the bellows' lever (m): its middle past the bellows' own (x), its bar's height, how far its back end and its fore end
 *  reach from the bar, and the chain from it down to the lid at rest */
const LEVER = { x: 0.44, y: 1.93, back: 0.44, fore: 0.46, chain: 0.92 };
/** how far down the bellows the lid's staple is, from the nozzle (m) */
const STAPLE = 0.78;

/** The bellows: two boards of a teardrop's outline, a hide pleated between them, a nozzle into the hearth's cheek, on a
 *  trestle under a lever whose far end hangs a pull for the hand. */
function buildBellows(root: Node, M: ForgeMats, t: Trays): { breathe(open: number): void; pull(out: Vec3): Vec3 } {
  const { x, z } = BELLOWS, base = 0.8, long = 1.0, rng = mulberry(4708);
  // (laid along x, its nozzle to the hearth on its west)
  const outline = (t01: number): number => 0.045 + 0.27 * Math.sin(Math.PI * Math.min(1, 0.12 + t01 * 0.82)) ** 0.8;
  const noseX = x - 0.44, tail = long - 0.1;
  for (const s of [-1, 1]) {
    t.wood.stand(0.08, base - 0.03, 0.08, x - 0.12, 0.02, z + s * 0.24, { edge: 0.012, tint: drawn(rng, OAK), grain: 'y' });
    t.wood.stand(0.08, base - 0.03, 0.08, x + 0.42, 0.02, z + s * 0.24, { edge: 0.012, tint: drawn(rng, OAK), grain: 'y' });
    t.wood.hewn(0.66, 0.07, 0.06, x + 0.15, base - 0.06, z + s * 0.24, { edge: 0.01, tint: drawn(rng, OAK), grain: 'x' });
    // the lever's posts, before the bellows' tail
    t.wood.stand(0.08, 1.94, 0.08, x + LEVER.x + s * 0.27, 0.02, z + LEVER.back, { edge: 0.014, tint: drawn(rng, OAK), grain: 'y' });
  }
  t.wood.hewn(0.66, 0.08, 0.08, x + LEVER.x, LEVER.y, z + LEVER.back, { edge: 0.014, tint: DARK, grain: 'x' });
  t.metal.turned([[0.055, 0], [0.04, 0.1], [0.026, 0.3], [0.03, 0.31], [0.001, 0.31]], noseX + 0.05, base + 0.03, z, COPPER, 12, [0, 0, Math.PI / 2]);
  // a leaf's board, cut to the outline
  const board = (): Batch => {
    const b = new Batch(0.6, 4709), n = 9;
    for (let k = 0; k < n; k++) {
      const u0 = k / n, u1 = (k + 1) / n, w0 = outline(u0), w1 = outline(u1);
      b.hewn(tail / n * 1.02, 0.032, (w0 + w1), (u0 + u1) / 2 * tail, 0, 0, { edge: 0.006, tint: OAK[1], grain: 'x' });
    }
    return b;
  };
  const low = new Node();
  low.position.set(noseX, base, z);
  const lowMesh = board().mesh(M.woodFree, 'bellows leaf');
  low.add(lowMesh);
  root.add(low);
  const top = new Node();
  top.position.set(noseX, base + 0.05, z);
  const lid = board();
  lid.hewn(0.05, 0.05, 0.3, STAPLE, 0.03, 0, { edge: 0.01, tint: DARK, grain: 'z' });
  top.add(lid.mesh(M.woodFree, 'bellows lid'));
  // the hide's edge nailed to the lid all round over a strip of itself, two irons across the lid
  const nails = new Batch(1, 4717);
  for (let k = 0; k < 13; k++) for (const s of [-1, 1]) {
    const u = 0.06 + (k / 12) * 0.92;
    nails.put(shapes.sphere(0.0085, 6, 4), u * tail, 0.017, s * (outline(u) - 0.018), BRASS, [0, 0, 0], [1, 0.6, 1]);
  }
  for (const u of [0.3, 0.62]) nails.hewn(0.034, 0.008, outline(u) * 2 - 0.08, u * tail, 0.019, 0, { edge: 0.002, tint: BLACK });
  top.add(nails.mesh(M.metal, 'bellows nails', false));
  top.userData.noMerge = true;
  root.add(top);
  // the hide between: folds down its sides and round its tail, its points set as it breathes
  const ribs = 22, folds = 6, hide = new Geometry();
  const at = new Float32Array((ribs + 1) * (folds + 1) * 3), colours: number[] = [], index: number[] = [];
  const edge = (k: number): [number, number] => {
    // round the outline from the nose down one side, round the tail and back up the other
    const u = k / ribs * 2 - 1, along = 1 - Math.abs(u) ** 1.6, side = u < 0 ? -1 : 1;
    const w = Math.abs(u) < 0.16 ? outline(0.985) * (Math.abs(u) / 0.16) : outline(along);
    return [along * tail, side * w];
  };
  for (let k = 0; k <= ribs; k++) for (let f = 0; f <= folds; f++) {
    const deep = f % 2 ? 1 : 0.62;
    colours.push(0.22 * deep, 0.085 * deep, 0.036 * deep);
    if (k < ribs && f < folds) {
      const a = k * (folds + 1) + f, b = a + folds + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const positions = floats(at, 3);
  hide.setAttribute('position', positions);
  hide.setAttribute('normal', floats(new Float32Array(at.length), 3));
  hide.setAttribute('uv', floats(new Float32Array(at.length / 3 * 2), 2));
  hide.setAttribute('color', floats(colours, 3));
  hide.setIndex(index);
  const skin = new Mesh(hide, M.hide);
  skin.position.copy(low.position);
  skin.userData.noMerge = true;
  skin.castShadow = skin.receiveShadow = true;
  skin.name = 'bellows hide';
  root.add(skin);
  // the lever over its tail, front to back on its posts' bar: its back end lifts the lid by a chain, its fore end hangs the
  // pull before the smith
  const lever = new Node();
  lever.position.set(x + LEVER.x, LEVER.y + 0.05, z + LEVER.back);
  lever.userData.noMerge = true;
  const arm = new Batch(0.6, 4710);
  arm.hewn(0.06, 0.055, LEVER.back + LEVER.fore + 0.12, 0, 0.02, (LEVER.fore - LEVER.back) / 2, { edge: 0.012, tint: PALE[1], grain: 'z' });
  lever.add(arm.mesh(M.woodFree, 'bellows lever'));
  root.add(lever);
  const rope = new Node();
  rope.userData.noMerge = true;
  const cord = new Batch(1, 4711);
  cord.rod([0, 0, 0], [0, -0.42, 0], 0.007, BLACK);
  cord.hewn(0.19, 0.03, 0.03, 0, -0.44, 0, { edge: 0.009, tint: COPPER });
  rope.add(cord.mesh(M.metal, 'bellows pull', false));
  root.add(rope);
  const link = new Node();
  link.userData.noMerge = true;
  const chain = new Batch(1, 4712);
  chain.rod([0, 0, 0], [0, 1, 0], 0.006, BLACK);
  link.add(chain.mesh(M.metal, 'bellows chain', false));
  root.add(link);
  // Each stroke moves these parts beyond their resting bounds. The lower leaf stays fixed.
  for (const part of [top, skin, lever, rope, link]) onTheMove(part);
  const breathe = (open: number): void => {
    const tilt = 0.05 + open * 0.3;
    top.rotation.z = tilt;
    for (let k = 0; k <= ribs; k++) {
      const [ex, ez] = edge(k);
      for (let f = 0; f <= folds; f++) {
        const s = f / folds, out = f % 2 ? 1.0 : 0.86 - open * 0.0;
        const a = tilt * s, i = (k * (folds + 1) + f) * 3;
        at[i] = Math.cos(a) * ex * (0.92 + 0.08 * out);
        at[i + 1] = 0.012 + s * 0.036 + Math.sin(a) * ex;
        at[i + 2] = ez * out;
      }
    }
    positions.needsUpdate = true;
    hide.computeVertexNormals();
    hide.computeBoundingSphere();
    // (the lever's back end over the lid's staple, as high as the chain between them holds it)
    const sy = base + 0.08 + Math.sin(tilt) * STAPLE, sx = noseX + Math.cos(tilt) * STAPLE;
    lever.rotation.x = Math.asin(Math.max(-0.9, Math.min(0.9, (sy + LEVER.chain - lever.position.y) / LEVER.back)));
    const c = Math.cos(lever.rotation.x), tipY = lever.position.y + Math.sin(lever.rotation.x) * LEVER.back, tipZ = lever.position.z - c * LEVER.back;
    link.position.set(sx, sy, z);
    link.scale.y = Math.hypot(tipY - sy, tipZ - z, lever.position.x - sx);
    link.rotation.set(Math.atan2(tipZ - z, tipY - sy), 0, Math.atan2(sx - lever.position.x, tipY - sy));
    rope.position.set(lever.position.x, lever.position.y - Math.sin(lever.rotation.x) * LEVER.fore, lever.position.z + c * LEVER.fore);
  };
  breathe(0.3);
  return { breathe, pull: (out) => out.set(rope.position.x, rope.position.y - 0.44, rope.position.z) };
}

/** Everything the forge works with, laid into `t` and what moves of it added to `root` (the forge's frame). */
export function buildTools(root: Node, M: ForgeMats, t: Trays, water: Material): ForgeParts {
  layAnvil(t);
  layTub(t);
  layGrindstone(t);
  layBench(t);
  layCoal(t);
  layWares(t);
  laySign(t);
  layStock(t);
  const { x: rx, z: rz, facing } = SWORD_RACK;
  t.wood.within(rx, 0, rz, [0, facing, 0], () => t.metal.within(rx, 0, rz, [0, facing, 0], () => layRack(t)));
  // the grindstone: coarse grit, a chip or two gone from its rim, its iron arms
  const wheel = new Node();
  wheel.position.set(GRINDSTONE.x, GRINDSTONE.axle, GRINDSTONE.z);
  wheel.userData.noMerge = true;
  const grit = new Batch(1.4, 4713), rng = mulberry(4714), { r, thick } = GRINDSTONE;
  const rim = shapes.cylinder(r, r, thick, 28, 1);
  grit.put(rim, 0, 0, 0, 0xb9ab92, [0, 0, Math.PI / 2]);
  for (let k = 0; k < 7; k++) {
    const a = rng() * Math.PI * 2, rr = 0.1 + rng() * 0.2;
    for (const s of [-1, 1]) grit.put(shapes.cylinder(0.03 + rng() * 0.03, 0.05, 0.004, 7), s * (thick / 2), Math.sin(a) * rr, Math.cos(a) * rr, 0x988a74, [0, 0, Math.PI / 2]);
  }
  wheel.add(grit.mesh(M.stoneFree, 'grindstone'));
  const axle = new Batch(1, 4715);
  axle.rod([-0.32, 0, 0], [0.3, 0, 0], 0.018, IRON[2]);
  for (const s of [-1, 1]) axle.hewn(0.012, 0.17, 0.17, s * (thick / 2 + 0.006), 0, 0, { edge: 0.004, tint: IRON[1] });
  axle.hewn(0.02, 0.16, 0.03, 0.3, 0.07, 0, { edge: 0.006, tint: IRON[0] });
  axle.rod([0.3, 0.14, 0], [0.38, 0.14, 0], 0.013, PALE[1]);
  wheel.add(axle.mesh(M.metal, 'grindstone axle', false));
  root.add(wheel);
  onTheMove(wheel);
  const bellows = buildBellows(root, M, t);
  // the rack's swords: one mesh, each with a hilt of its own, as many of it drawn as hang there
  const all = new Batch(1, 4716), upTo = [0];
  const slot = (k: number, out: Vec3): Vec3 => {
    const along = (k - (SWORD_RACK.slots - 1) / 2) * SWORD_RACK.gap;
    return out.set(rx + Math.cos(facing) * along, SWORD_RACK.rail, rz - Math.sin(facing) * along);
  };
  for (let k = 0; k < SWORD_RACK.slots; k++) {
    const at = slot(k, new Vec3());
    all.within(at.x, at.y, at.z, [0, facing, 0], () => laySword(all, k));
    upTo.push(all.triangles * 3);
  }
  const swords = all.mesh(M.blade, 'forged swords');
  swords.userData.noMerge = true;
  const hang = (count: number): void => { swords.geometry.setDrawRange(0, upTo[count]); swords.visible = count > 0; };
  hang(4);
  root.add(swords);
  const surface = new Mesh(shapes.circle(QUENCH.r - 0.015, 22).rotateX(-Math.PI / 2), water);
  surface.position.set(QUENCH.x, QUENCH.water, QUENCH.z);
  surface.receiveShadow = true;
  surface.name = 'quench water';
  root.add(surface);
  return { wheel, ...bellows, hang, slot, water: surface };
}
