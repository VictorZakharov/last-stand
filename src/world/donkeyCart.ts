// The small cart the donkey draws (from Kenneth's picture: a high-sided cart of worn planks, its paint flaking, rusted
// straps and big spoked wheels), and the crate of swords that rides in it. Built of batches as the forge is
// (forgeKit.ts), in the donkey's own frame as it stands in the shafts: +z the way it goes. Its body tips about the
// saddle its shafts hang from, its wheels turn, and its tailboard drops for the crate.
import { Color, floats, Geometry, LitMaterial, type Material, Mesh, Node, Quat, Vec2, Vec3 } from '../engine/api/index.ts';
import * as solids from '../engine/api/shapes/index.ts';
import { seeThrough } from '../core/seeThrough';
import { pbrMaterialMaps, wood as grainOf } from '../core/textures';
import { clamp, mulberry } from '../util';
import { TUGS } from '../entities/models/donkeyTack';
import { Batch, drawn, type ForgeMats, type Shade } from './forgeKit';
import { SWORD } from './forgeTools';

/** The cart as it stands behind the donkey (m): its bed's floor, its front and tail, half its width inside, its sides'
 *  height and thickness; its axle, its wheels' radius and how far out they run. */
export const CART = { floor: 0.655, front: -0.96, tail: -2.2, half: 0.44, high: 0.43, thick: 0.03, axle: { y: 0.5, z: -1.6 }, wheel: 0.5, track: 0.6 };
/** The crate: its outer size (m; `long` the way the swords lie), and how high its rope handles hang. */
export const CRATE = { long: 1.12, wide: 0.42, high: 0.34, board: 0.02, grip: 0.235 };

const PLANKS = [0x6d6456, 0x5e564a, 0x776c5a, 0x544d42] as const, OAK = [0x6a5038, 0x5d4530, 0x745a40] as const;
const RUST = 0x5a3320, IRON = 0x34302e, STRAW = [0xc4a35a, 0xb08e48, 0xd3b670] as const;

/** Bare weathered wood: the village's grain in its relief, its colour all its vertices' (the painted map is a dark oak's). */
function greyWood(): Material {
  const maps = pbrMaterialMaps(grainOf(), 1, 1);
  return seeThrough(new LitMaterial({ name: 'cartWood', vertexColors: true, roughness: 0.93, normalMap: maps.normalMap, normalScale: new Vec2(0.42, 0.42) }), 'prop');
}
let grey: Material | null = null;
const cartWood = (): Material => (grey ??= greyWood());

function drift(x: number, y: number, z: number): number {
  return 0.5 + 0.25 * Math.sin(x * 1.7 + 2.1 * Math.sin(y * 1.3 + z)) + 0.25 * Math.sin(z * 2.3 + 1.7 * Math.sin(x * 1.1 - y * 1.9));
}
const rise = (from: number, to: number, at: number): number => { const t = clamp((at - from) / (to - from), 0, 1); return t * t * (3 - 2 * t); };
const PAINT = new Color(0x8f8877), OCHRE = new Color(0x9a6f34), STAIN = new Color(0x2e2a26), RUSTY = new Color(0x8a4a24), BARE = new Color(0x4a3a36);
/** old planks: what's left of a pale paint in flakes, ochre where damp has been, black in the grain and by the ground */
const weathered: Shade = (x, y, z, c) => {
  const flake = drift(x * 19 + 3, y * 47, z * 13), damp = drift(x * 7, y * 11 + 5, z * 6), grain = drift(x * 6 + 2, y * 160, z * 5);
  c.lerp(PAINT, 0.55 * rise(0.56, 0.66, flake));
  c.lerp(OCHRE, 0.5 * rise(0.7, 0.86, damp) * rise(0.35, 0.5, flake));
  c.lerp(STAIN, 0.62 * rise(0.66, 0.82, drift(x * 11 + 9, y * 16, z * 9)));
  c.multiplyScalar(0.8 + 0.4 * grain);
};
const rusted: Shade = (x, y, z, c) => {
  c.lerp(RUSTY, 0.75 * rise(0.45, 0.7, drift(x * 40, y * 36, z * 40)));
  c.lerp(BARE, 0.6 * rise(0.6, 0.8, drift(x * 23 + 4, y * 29, z * 31)));
};

/** A plank `long` by `high` by `thick` (its length along z, its faces ±x), finely faced so its paint can flake, its
 *  ends and edges worn, its grain split a little. */
function plank(long: number, high: number, thick: number, rng: () => number): Geometry {
  const nz = Math.max(6, Math.round(long / 0.032)), ny = Math.max(3, Math.round(high / 0.024)), at: number[] = [], uv: number[] = [], index: number[] = [];
  const seed = rng() * 9, warp = (rng() - 0.5) * 0.007, sag = (rng() - 0.5) * 0.005, u0 = rng() * 5;
  const side = (s: number): void => {
    const base = at.length / 3;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nz; i++) {
      const v = j / ny * 2 - 1, u = i / nz * 2 - 1, edge = Math.max(rise(0.8, 1, Math.abs(v)) * 0.32, rise(0.965, 1, Math.abs(u)) * 0.36);
      const crack = drift(seed, j * 2.4 + seed, i * 0.23 + seed) > 0.9 ? 0.005 : 0;
      const ragged = Math.abs(u) === 1 ? (drift(seed * 3, j * 1.9, seed) - 0.5) * 0.012 : 0;
      at.push(s * (thick / 2 * (1 - edge) - crack) + warp * v * u, v * high / 2 + sag * (1 - u * u) + (Math.abs(v) === 1 ? (drift(i * 0.7 + seed, seed, j) - 0.5) * 0.005 : 0), u * long / 2 + ragged);
      uv.push(j / ny * high * 1.6 + u0, i / nz * long * 0.8);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nz; i++) {
      const a = base + j * (nz + 1) + i, b = a + 1, c = a + nz + 1, d = c + 1;
      if (s > 0) index.push(a, c, b, b, c, d); else index.push(a, b, c, b, d, c);
    }
  };
  side(1);
  side(-1);
  const half = (nz + 1) * (ny + 1);
  const seam = (a: number, b: number): void => { index.push(a, b, a + half, b, b + half, a + half); };
  for (let i = 0; i < nz; i++) { seam(i, i + 1); seam(ny * (nz + 1) + i + 1, ny * (nz + 1) + i); }
  for (let j = 0; j < ny; j++) { seam((j + 1) * (nz + 1), j * (nz + 1)); seam(j * (nz + 1) + nz, (j + 1) * (nz + 1) + nz); }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Loose straw in a box round (x, y, z), `half` its half sides: thin bent stalks in `b`. */
function straw(b: Batch, n: number, at: readonly [number, number, number], half: readonly [number, number, number], rng: () => number, long = 0.17): void {
  for (let k = 0; k < n; k++) {
    const x = at[0] + (rng() * 2 - 1) * half[0], y = at[1] + rng() * half[1], z = at[2] + (rng() * 2 - 1) * half[2], a = rng() * Math.PI * 2, l = long * (0.5 + rng() * 0.6), lift = (rng() - 0.35) * 0.3;
    const dx = Math.sin(a) * l / 2, dz = Math.cos(a) * l / 2, tint = drawn(rng, STRAW, 0.16);
    b.rod([x - dx, y, z - dz], [x, y + 0.012 + Math.max(0, lift) * 0.06, z], 0.0021, tint, 0.0021, 3);
    b.rod([x, y + 0.012 + Math.max(0, lift) * 0.06, z], [x + dx, y + lift * 0.09, z + dz], 0.0021, tint, 0.0012, 3);
  }
}

/** The cart built: `node` in the donkey's frame, `body` what tips with the shafts, its wheels to turn (about x), and
 *  its tailboard (`gate`: 0 shut, turned back about its foot to drop). */
/** Its nodes: `hooks`, the two that hold its tailboard up, its left one first. */
export interface Cart { node: Node; body: Node; wheels: Node[]; gate: Node; hooks: [Node, Node]; bed: Vec3 }

export function buildCart(M: ForgeMats): Cart {
  const node = new Node(), body = new Node(), gate = new Node(), rng = mulberry(8121);
  node.name = 'donkey cart';
  node.add(body);
  const wood = new Batch(0.9, 8122, weathered), oak = new Batch(0.9, 8123), iron = new Batch(1, 8124, rusted), hay = new Batch(1, 8125);
  const { floor, front, tail, half, high, thick, axle, wheel, track } = CART, long = front - tail, mid = (front + tail) / 2, courses = 3, each = high / courses;
  // its sides, three planks each, held by stakes outside and rusted straps, their heads bolted through
  for (const s of [-1, 1]) {
    for (let k = 0; k < courses; k++) wood.put(plank(long + 0.02, each - 0.006, thick, rng), s * (half + thick / 2), floor + each * (k + 0.5), mid, drawn(rng, PLANKS, 0.1));
    for (const [z, from, to, tint] of [[front - 0.16, 0.02, 0.4, 0x5a4a3c], [mid + 0.12, -0.1, 0.25, 0x6e6152], [mid - 0.26, -0.1, 0.44, 0x5a4a3c]] as const) {
      wood.hewn(0.034, to - from, 0.055, s * (half + thick + 0.015), floor + (from + to) / 2, z, { edge: 0.008, rough: 0.003, tint, grain: 'y' });
    }
    for (const z of [front - 0.045, front - 0.36, mid - 0.06, tail + 0.05]) {
      const tall = z === mid - 0.06 ? 0.3 : high - 0.03;
      iron.hewn(0.006, tall, 0.036, s * (half + thick + 0.0035), floor + tall / 2 + 0.01, z, { edge: 0.002, rough: 0.001, tint: RUST });
      iron.studs([0.05, tall * 0.5, tall - 0.03].map((y) => [s * (half + thick + 0.008), floor + y, z] as const), [s, 0, 0], 0.0095, IRON);
    }
    // the rail along its top, worn by hands, and the hook that holds the tailboard up
    oak.hewn(thick + 0.022, 0.03, long + 0.05, s * (half + thick / 2), floor + high + 0.012, mid, { edge: 0.009, rough: 0.003, tint: 0x75614a, grain: 'z' });
    iron.put(solids.torus(0.017, 0.0036, 6, 12), s * (half + thick + 0.0095), floor + high - 0.07, tail + 0.05, IRON, [0, Math.PI / 2, 0]);
  }
  // its front board, and the corner irons round it
  for (let k = 0; k < courses; k++) wood.put(plank(half * 2, each - 0.006, thick, rng), 0, floor + each * (k + 0.5), front - thick / 2, drawn(rng, PLANKS, 0.1), [0, Math.PI / 2, 0]);
  for (const s of [-1, 1]) {
    iron.hewn(0.075, high * 0.42, 0.006, s * (half - 0.05), floor + high * 0.24, front + 0.003, { edge: 0.002, tint: RUST });
    iron.hewn(0.04, high * 0.4, 0.006, s * (half - 0.09), floor + high * 0.74, front + 0.003, { edge: 0.002, tint: RUST });
    iron.studs([0.06, 0.15, 0.27, 0.36].map((y) => [s * (half - (y < 0.2 ? 0.05 : 0.09)), floor + y, front + 0.008] as const), [0, 0, 1], 0.0095, IRON);
  }
  // its floor, and the frame it stands on: two long sills, bearers across, the axle's beam
  for (let k = 0; k < 6; k++) wood.put(plank(long, half * 2 / 6 - 0.006, 0.026, rng), (k - 2.5) * half * 2 / 6, floor - 0.013, mid, drawn(rng, PLANKS, 0.1), [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) oak.hewn(0.06, 0.075, long + 0.16, s * (half - 0.06), floor - 0.065, mid + 0.02, { edge: 0.01, rough: 0.004, tint: drawn(rng, OAK), grain: 'z' });
  for (const z of [front - 0.03, axle.z + 0.3, axle.z - 0.3, tail + 0.03]) oak.hewn(half * 2 + 0.09, 0.05, 0.06, 0, floor - 0.052, z, { edge: 0.009, rough: 0.003, tint: drawn(rng, OAK), grain: 'x' });
  oak.hewn(half * 2 - 0.02, 0.1, 0.1, 0, axle.y + 0.045, axle.z, { edge: 0.014, rough: 0.004, tint: drawn(rng, OAK), grain: 'x' });
  iron.rod([-track - 0.05, axle.y, axle.z], [track + 0.05, axle.y, axle.z], 0.02, IRON, 0.02, 10);
  for (const s of [-1, 1]) {
    iron.hewn(0.03, 0.16, 0.13, s * (half - 0.06), axle.y + 0.04, axle.z, { edge: 0.006, tint: RUST });
    iron.studs([[s * (half - 0.043), axle.y + 0.09, axle.z + 0.04], [s * (half - 0.043), axle.y + 0.09, axle.z - 0.04]], [s, 0, 0], 0.01, IRON);
  }
  // its shafts: ash poles bolted under the sills, bowing out past the donkey's flanks and up to the saddle's loops
  for (const s of [-1, 1]) {
    const line: [number, number, number][] = [[half - 0.02, floor - 0.115, front - 0.42], [half - 0.01, floor - 0.1, front], [0.408, 0.606, -0.68], [0.37, 0.655, -0.36], [0.326, 0.703, -0.06], [TUGS.x, TUGS.y, TUGS.z], [0.312, 0.735, 0.3], [0.322, 0.752, 0.44]];
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i], line[i + 1]], r = (k: number): number => 0.029 - 0.0013 * k;
      oak.rod([s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], r(i), 0x7a5c3c, r(i + 1), 10);
      oak.put(solids.sphere(r(i + 1), 10, 6), s * b[0], b[1], b[2], 0x7a5c3c);
    }
    iron.turned([[0.03, -0.03], [0.0325, -0.028], [0.0325, 0.028], [0.03, 0.03]], s * 0.419, 0.592, -0.78, IRON, 12, [Math.PI / 2 + 0.16, 0, 0]);
    iron.turned([[0.024, 0], [0.0255, 0.004], [0.0245, 0.04], [0.014, 0.052], [0.001, 0.054]], s * 0.319, 0.748, 0.405, IRON, 10, [Math.PI / 2 - 0.12, 0, 0]);
    for (const z of [front - 0.08, front - 0.34]) iron.hewn(0.075, 0.075, 0.03, s * (half - 0.017), floor - 0.105, z, { edge: 0.006, tint: RUST });
    // the traces' hooks, and the staple the breeching's strap takes
    iron.put(solids.torus(0.016, 0.0036, 6, 12), s * 0.4, 0.655, -0.6, IRON, [0, Math.PI / 2, 0]);
  }
  oak.hewn(half * 2 + 0.02, 0.045, 0.05, 0, floor - 0.1, front + 0.1, { edge: 0.012, rough: 0.003, tint: 0x6d5238, grain: 'x' });
  straw(hay, 90, [0, floor + 0.003, mid], [half - 0.09, 0.02, long / 2 - 0.1], rng);
  body.add(wood.mesh(cartWood(), 'cart planks'), oak.mesh(cartWood(), 'cart frame'), iron.mesh(M.metal, 'cart irons', false), hay.mesh(M.hide, 'cart straw', false));
  // its tailboard, hung by its foot
  {
    const w = new Batch(0.9, 8130, weathered), m = new Batch(1, 8131, rusted);
    for (let k = 0; k < courses; k++) w.put(plank(half * 2 - 0.012, each - 0.006, thick, rng), 0, each * (k + 0.5), 0, drawn(rng, PLANKS, 0.1), [0, Math.PI / 2, 0]);
    for (const s of [-1, 1]) {
      w.hewn(0.06, high - 0.03, 0.026, s * 0.27, high / 2, -0.027, { edge: 0.007, rough: 0.003, tint: 0x5f4f40, grain: 'y' });
      m.hewn(0.034, 0.24, 0.006, s * 0.2, 0.11, -0.0185, { edge: 0.002, tint: RUST });
      m.turned([[0.011, -0.05], [0.011, 0.05]], s * 0.2, -0.012, -0.014, IRON, 8, [0, 0, Math.PI / 2]);
      m.studs([[s * 0.2, 0.05, -0.023], [s * 0.2, 0.13, -0.023], [s * 0.2, 0.2, -0.023]], [0, 0, -1], 0.009, IRON);
      m.rod([s * (half - 0.03), high - 0.07, -0.02], [s * (half + 0.055), high - 0.07, -0.02], 0.006, IRON, 0.006, 7);
    }
    gate.name = 'cart tailboard';
    gate.position.set(0, floor, tail + thick / 2);
    gate.add(w.mesh(cartWood(), 'tailboard planks'), m.mesh(M.metal, 'tailboard irons', false));
    body.add(gate);
  }
  // the hooks that hold it, each hung from its ring, over the board's own rod
  const hooks = [1, -1].map((s) => {
    const hook = new Node(), m = new Batch(1, 8135 + s, rusted);
    m.rod([0, 0.006, 0.004], [0, 0.0095, -0.062], 0.0055, IRON, 0.005, 7);
    m.rod([0, 0.0095, -0.062], [0, -0.016, -0.074], 0.005, IRON, 0.0036, 7);
    m.put(solids.torus(0.0105, 0.0034, 6, 12), 0, 0, 0.004, IRON, [0, Math.PI / 2, 0]);
    hook.name = 'cart hook';
    hook.position.set(s * (half + thick + 0.0095), floor + high - 0.066, tail + 0.05);
    hook.add(m.mesh(M.metal, 'hook iron', false));
    body.add(hook);
    return hook;
  }) as [Node, Node];
  // its wheels: a turned hub, twelve spokes a little dished, six felloes and an iron tyre
  const wheels = [-1, 1].map((s) => {
    const spin = new Node(), w = new Batch(0.9, 8140 + s, (x, y, z, c) => weathered(y * 1.3, z * 1.3, x, c)), m = new Batch(1, 8150 + s, rusted), R = wheel;
    const ringed = (b: Batch, inner: number, outer: number, wide: number, tint: number, around: number): void =>
      b.turned([[inner, -wide / 2], [outer - 0.004, -wide / 2], [outer, -wide / 2 + 0.004], [outer, wide / 2 - 0.004], [outer - 0.004, wide / 2], [inner, wide / 2], [inner, -wide / 2]], 0, 0, 0, tint, around, [0, 0, Math.PI / 2]);
    ringed(w, R - 0.075, R - 0.012, 0.05, 0x7d6f5e, 48);
    ringed(m, R - 0.0125, R, 0.056, 0x4a3026, 48);
    w.turned([[0.001, -0.1], [0.045, -0.1], [0.062, -0.085], [0.074, -0.04], [0.077, 0], [0.074, 0.04], [0.062, 0.085], [0.045, 0.1], [0.001, 0.1]], 0, 0, 0, 0x6f5a44, 18, [0, 0, Math.PI / 2]);
    for (const x of [-0.083, -0.045, 0.045, 0.083]) m.turned([[0.06, -0.008], [x * x > 0.004 ? 0.0655 : 0.0765, -0.007], [x * x > 0.004 ? 0.0655 : 0.0765, 0.007], [0.06, 0.008]], x, 0, 0, RUST, 18, [0, 0, Math.PI / 2]);
    m.turned([[0.001, 0.13], [0.016, 0.128], [0.026, 0.115], [0.03, 0.095]], 0, 0, 0, RUST, 12, [0, 0, -s * Math.PI / 2]);
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, dy = Math.cos(a), dz = Math.sin(a), lean = s * 0.012;
      w.rod([-lean, dy * 0.06, dz * 0.06], [lean, dy * (R - 0.06), dz * (R - 0.06)], 0.0195, drawn(rng, PLANKS, 0.1), 0.0145, 8);
      if (k % 2) {
        w.hewn(0.052, 0.066, 0.004, 0, dy * (R - 0.043), dz * (R - 0.043), { edge: 0.001, tint: 0x2f2822, turn: [a, 0, 0] });
        for (const e of [-0.06, 0.06]) m.studs([-1, 1].map((q) => [q * 0.026, Math.cos(a + e) * (R - 0.043), Math.sin(a + e) * (R - 0.043)] as const), [1, 0, 0], 0.007, IRON);
      }
    }
    spin.name = 'cart wheel';
    spin.position.set(s * track, axle.y, axle.z);
    spin.add(w.mesh(cartWood(), 'wheel wood'), m.mesh(M.metal, 'wheel iron'));
    body.add(spin);
    return spin;
  });
  return { node, body, wheels, gate, hooks, bed: new Vec3(0, floor, mid) };
}

/** The crate the swords go off in: open-topped, its foot's middle at the node's origin, its length along z. */
export interface Crate { node: Node; swords: Mesh[]; lie(k: number, at: Vec3, turn: Quat): void }

export function buildCrate(M: ForgeMats, sword: (material: ForgeMats, hilt: number) => Mesh, count: number): Crate {
  const node = new Node(), rng = mulberry(8161), wood = new Batch(0.9, 8162), iron = new Batch(1, 8163, rusted), hay = new Batch(1, 8164), { long, wide, high, board, grip } = CRATE;
  node.name = 'sword crate';
  const pale = [0x9c7b52, 0x8d6e48, 0xa7865c] as const;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const y = 0.03 + (high - 0.03) / 3 * (k + 0.5), tall = (high - 0.03) / 3 - 0.012;
      wood.put(plank(long, tall, board, rng), s * (wide - board) / 2, y, 0, drawn(rng, pale, 0.12));
      wood.put(plank(wide - board * 2, tall, board, rng), 0, y, s * (long - board) / 2, drawn(rng, pale, 0.12), [0, Math.PI / 2, 0]);
    }
    for (const t of [-1, 1]) {
      wood.hewn(0.05, high + 0.004, 0.022, s * (wide / 2 - 0.02), high / 2, t * (long / 2 + 0.011), { edge: 0.005, rough: 0.002, tint: drawn(rng, pale, 0.12), grain: 'y' });
      for (const z of [0.3, 0.52]) wood.hewn(0.02, high, 0.05, s * (wide / 2 + 0.01), high / 2, t * z, { edge: 0.005, rough: 0.002, tint: drawn(rng, pale, 0.12), grain: 'y' });
      for (const y of [0.05, high - 0.05]) {
        iron.hewn(0.004, 0.032, 0.09, s * (wide / 2 + 0.0215), y, t * (long / 2 - 0.02), { edge: 0.001, tint: RUST });
        iron.hewn(0.09, 0.032, 0.004, s * (wide / 2 - 0.022), y, t * (long / 2 + 0.0235), { edge: 0.001, tint: RUST });
        iron.studs([[s * (wide / 2 + 0.024), y, t * (long / 2 - 0.005)], [s * (wide / 2 + 0.024), y, t * (long / 2 - 0.05)]], [s, 0, 0], 0.006, IRON);
      }
    }
    // its handles, loops of rope through its long sides
    for (let k = 0; k < 9; k++) {
      const p = (u: number): [number, number, number] => { const a = u * Math.PI; return [s * (wide / 2 + 0.002 + 0.062 * Math.sin(a)), grip + 0.035 - 0.035 * Math.sin(a), Math.cos(a) * 0.085]; };
      wood.rod(p(k / 9), p((k + 1) / 9), 0.0105, k % 2 ? 0xb59a6a : 0xa58a5c, 0.0105, 8);
    }
    for (const t of [-1, 1]) wood.put(solids.sphere(0.02, 8, 6), s * (wide / 2 - board - 0.004), grip + 0.035, t * 0.085, 0xa58a5c);
  }
  for (let k = 0; k < 4; k++) wood.put(plank(long - 0.02, wide / 4 - 0.006, board, rng), (k - 1.5) * wide / 4, 0.02, 0, drawn(rng, pale, 0.12), [0, 0, Math.PI / 2]);
  for (const z of [-0.4, 0, 0.4]) wood.hewn(wide, 0.022, 0.05, 0, 0.004 + 0.007, z, { edge: 0.004, tint: drawn(rng, pale, 0.12), grain: 'x' });
  straw(hay, 260, [0, 0.035, 0], [wide / 2 - 0.06, 0.085, long / 2 - 0.09], rng, 0.16);
  node.add(wood.mesh(cartWood(), 'crate wood'), iron.mesh(M.metal, 'crate irons', false), hay.mesh(M.hide, 'crate straw', false));
  const swords = Array.from({ length: count }, (_, k) => {
    // (the rack's last comes off it first, and lies lowest)
    const mesh = sword(M, count - 1 - k);
    mesh.name = `crated sword ${k}`;
    mesh.visible = false;
    node.add(mesh);
    return mesh;
  });
  const flat = new Quat(), roll = new Quat(), X = new Vec3(1, 0, 0), Y = new Vec3(0, 1, 0);
  return {
    node, swords,
    // (laid flat and straight, hilts and points by turns, two layers of three on the straw, side by side)
    lie: (k, at, turn) => {
      const way = k % 2 ? 1 : -1, row = [1, 0, 2][k % 3], layer = Math.floor(k / 3);
      at.set((row - 1) * 0.108, 0.135 + layer * 0.045, way * (SWORD.blade / 2 - SWORD.grip / 2 - 0.02));
      flat.setFromAxisAngle(X, way > 0 ? Math.PI / 2 : -Math.PI / 2);
      turn.copy(flat).multiply(roll.setFromAxisAngle(Y, 0.02 * Math.sin(k * 2.3)));
    },
  };
}
