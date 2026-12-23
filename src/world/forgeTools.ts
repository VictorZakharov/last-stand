// What the blacksmith's forge works with (data/forge.ts lays it out; its building is world/forge.ts): the anvil on its
// stump, the quench tub, the grindstone, the bellows, the bench, the coal, the rack of finished swords, and the wall of
// what the smith has made. What moves (the bellows' leaves, the wheel, the swords as they're hung) is a part of its
// own, handed back for the smith's work to move (world/smithLife.ts).
import { floats, Geometry, InstancedMesh, type Material, Mat4, Mesh, Node, Quat, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { ANVIL, BELLOWS, BENCH, COAL, FRAME, GRINDSTONE, QUENCH, STOCK, SWORD_RACK } from '../data/forge';
import { mulberry } from '../util';
import { Batch, drawn, type ForgeMats } from './forgeKit';

const IRON = [0x4a4c52, 0x43454b, 0x52555b], BLACK = 0x2c2d31, STEEL = 0xb4bac2, BRIGHT = 0xd2d7dc, BRASS = 0xb08a45, COPPER = 0xa8653f;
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

/** A finished sword laid into `b`, its guard's middle at the frame's origin, its point down. */
export function laySword(b: Batch, blade = SWORD.blade, brass = BRASS, grip = LEATHER_DARK): void {
  b.put(bladeGeometry(blade, SWORD.half, SWORD.thick), 0, -0.012, 0, BRIGHT);
  layHilt(b, brass, grip);
}

/** A sword's hilt over the frame's origin: its guard, its bound grip and its pommel. */
export function layHilt(b: Batch, brass = BRASS, grip = LEATHER_DARK): void {
  b.hewn(SWORD.guard * 1.7, 0.02, 0.026, 0, 0, 0, { edge: 0.005, tint: brass });
  for (const s of [-1, 1]) b.put(shapes.sphere(0.014, 8, 6), s * SWORD.guard * 0.88, 0.003, 0, brass);
  b.turned([[0.0125, 0.008], [0.0155, 0.055], [0.0142, 0.09], [0.0125, SWORD.grip]], 0, 0, 0, grip, 9);
  for (const y of [0.03, 0.062, 0.094]) b.put(shapes.torus(0.0152, 0.0022, 5, 10), 0, y, 0, brass, [Math.PI / 2, 0, 0]);
  b.put(shapes.cylinder(0.024, 0.024, 0.018, 12), 0, SWORD.grip + 0.02, 0, brass, [Math.PI / 2, 0, 0]);
}

/** The anvil, a London pattern's: feet, waist, face, its step, horn and heel, on an oak stump bound in iron. */
function layAnvil(t: Trays): void {
  const { x, z, top } = ANVIL, foot = 0.5;
  const rng = mulberry(4701);
  // the stump: its bark's facets, its sawn top paler, two hoops round it
  t.wood.turned([[0.36, 0], [0.335, 0.06], [0.325, 0.3], [0.33, foot - 0.02], [0.315, foot], [0.001, foot]], x, 0, z, 0x7c5a40, 14);
  t.wood.turned([[0.3, 0], [0.2, 0.004], [0.001, 0.004]], x, foot, z, 0xa98560, 14);
  for (const y of [0.11, 0.39]) t.metal.turned([[0.335, -0.022], [0.345, -0.018], [0.345, 0.018], [0.335, 0.022]], x, y, z, BLACK, 18);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + 0.6;
    t.metal.hewn(0.045, 0.05, 0.02, x + Math.sin(a) * 0.35, 0.39, z + Math.cos(a) * 0.35, { edge: 0.006, tint: IRON[1], turn: [0, a, 0] });
  }
  const m = t.metal, how = (tint: number, topped: readonly [number, number] = [1, 1]) => ({ edge: 0.012, rough: 0.002, tint, top: topped });
  m.stand(0.37, 0.05, 0.27, x, foot, z, how(IRON[1], [0.92, 0.9]));
  m.stand(0.33, 0.07, 0.24, x, foot + 0.045, z, how(IRON[1], [0.62, 0.55]));
  m.stand(0.21, 0.09, 0.135, x, foot + 0.11, z, how(IRON[0]));
  m.stand(0.22, 0.07, 0.135, x + 0.01, foot + 0.185, z, how(IRON[0], [1.75, 1.0]));
  // the face, bright from the hammer, its worn edges, and the step before the horn
  m.stand(0.43, 0.075, 0.14, x + 0.03, top - 0.08, z, how(IRON[2]));
  m.stand(0.42, 0.014, 0.128, x + 0.03, top - 0.012, z, { edge: 0.006, tint: STEEL });
  m.stand(0.075, 0.07, 0.125, x - 0.215, top - 0.1, z, how(IRON[2]));
  m.stand(0.12, 0.06, 0.13, x + 0.28, top - 0.07, z, { ...how(IRON[2], [1.1, 1]) });
  // the horn, round under and flat on top, drawn to its point
  m.put(shapes.cone(0.066, 0.3, 14), x - 0.39, top - 0.082, z, IRON[2], [0, 0, Math.PI / 2 - 0.1], [0.86, 1, 0.94]);
  // the hardy hole, dark, in the heel
  m.stand(0.026, 0.004, 0.026, x + 0.2, top + 0.0005, z, { edge: 0.001, tint: 0x0c0c0e });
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
  for (const y of [0.16, 0.6]) t.metal.turned([[r + 0.02, -0.022], [r + 0.027, -0.018], [r + 0.027, 0.018], [r + 0.02, 0.022]], x, y, z, IRON[1], 22);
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
  // on it: hammers, a file, a dagger in the making, brass for hilts, a mug, a whetstone
  const lie = (dx: number, dz: number, yaw: number, lay: () => void): void => t.metal.within(x + dx, high, z + dz, [0, yaw, 0], lay);
  lie(0.12, -0.55, 0.5, () => { m.hewn(0.13, 0.05, 0.05, 0, 0.026, 0, { edge: 0.01, tint: IRON[2] }); });
  w.within(x + 0.12, high, z - 0.55, [0, 0.5, 0], () => { w.hewn(0.03, 0.024, 0.34, 0, 0.026, 0.15, { edge: 0.008, tint: PALE[0], grain: 'z' }); });
  lie(-0.05, -0.2, 1.2, () => { m.put(bladeGeometry(0.3, 0.02, 0.009), 0, 0.007, 0, BRIGHT, [Math.PI / 2, 0, 0]); m.hewn(0.022, 0.006, 0.1, 0, 0.006, 0.045, { edge: 0.002, tint: STEEL }); });
  lie(0.18, 0.02, 0.2, () => { for (let k = 0; k < 3; k++) m.hewn(0.17, 0.02, 0.026, 0, 0.01 + k * 0.02, 0.01 * k, { edge: 0.005, tint: BRASS, turn: [0, k * 0.4, 0] }); });
  for (let k = 0; k < 3; k++) m.put(shapes.cylinder(0.024, 0.024, 0.018, 12), x + 0.2 - k * 0.055, high + 0.009, z + 0.17 + (k % 2) * 0.03, BRASS);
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
  const bellows = buildBellows(root, M, t);
  // the rack's swords: one mesh, as many of it drawn as hang there
  const one = new Batch(1, 4716);
  laySword(one);
  const swords = new InstancedMesh(one.geometry(), M.metal, SWORD_RACK.slots);
  swords.count = 2;
  swords.name = 'forged swords';
  swords.castShadow = swords.receiveShadow = true;
  const slot = (k: number, out: Vec3): Vec3 => {
    const along = (k - (SWORD_RACK.slots - 1) / 2) * SWORD_RACK.gap;
    return out.set(rx + Math.cos(facing) * along, SWORD_RACK.rail, rz - Math.sin(facing) * along);
  };
  const m = new Mat4(), q = new Quat().setFromAxisAngle(new Vec3(0, 1, 0), facing), v = new Vec3(), unit = new Vec3(1, 1, 1);
  for (let k = 0; k < SWORD_RACK.slots; k++) swords.setMatrixAt(k, m.compose(slot(k, v), q, unit));
  swords.instanceMatrix.needsUpdate = true;
  swords.computeBoundingSphere();
  root.add(swords);
  const surface = new Mesh(shapes.circle(QUENCH.r - 0.015, 22).rotateX(-Math.PI / 2), water);
  surface.position.set(QUENCH.x, QUENCH.water, QUENCH.z);
  surface.receiveShadow = true;
  surface.name = 'quench water';
  root.add(surface);
  return { wheel, ...bellows, hang: (count) => { swords.count = count; }, slot, water: surface };
}
