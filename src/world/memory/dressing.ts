// What makes the old village lived in and its fall real (from Kenneth, of the breach, the captain and the lit windows:
// "this could use a lot better detail"): the rutted ground and its grass, the cottages' end walls, straw and wood stacks,
// the gate's iron, what the breach threw down, and the moon. village.ts lays it all; its frame is that file's.
import { Color, LitMaterial, Mat4, Mesh, Node, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { canvasOf, ctx2d, textureFromCanvas } from '../../core/textures';
import { clamp, mulberry } from '../../util';
import { moonFaceMaterial } from '../skyNodes';
import { block, broken, type Gather, hewn, put, type Rng, slips, toned } from './gather';

/** the trodden way's middle at `z`, and how far its mud goes either side (m) */
const wayAt = (z: number): number => -0.5 * Math.sin(z * 0.21);
/** the cart's ruts, off the way's middle (m) */
const RUT = 0.78;
/** where rain stands: x, z, how wide (m) */
const PUDDLES: readonly (readonly [number, number, number])[] = [[-1.7, 6.6, 0.75], [0.9, 4.2, 0.95], [-6.1, 5.2, 0.6], [2.6, 11.6, 0.9], [-1.4, 15.5, 1.1], [1.5, 21, 1]];

/** How much of the way's mud is at a point: 1 in its middle, 0 on the grass. */
export const mudAt = (x: number, z: number): number =>
  clamp(Math.exp(-(((x - wayAt(z)) / 2.1) ** 2)) * 1.15 + 0.9 * Math.exp(-((z - 3.4) ** 2) / 9 - (x + 3) ** 2 / 60), 0, 1);

/** How high the ground lies (m): never over the feet that stand on it at 0 by more than a finger. */
export function groundAt(x: number, z: number): number {
  const off = x - wayAt(z), mud = mudAt(x, z), far = Math.min(1, Math.abs(x) / 14) * (z < -2 || Math.abs(x) > 11 ? 1 : 0);
  const clods = (valueNoise3(x * 2.1, 0, z * 2.1, 3) - 0.5) * 0.05 + (valueNoise3(x * 6, 0, z * 6, 4) - 0.5) * 0.03 * mud;
  const ruts = -0.05 * mud * (Math.exp(-(((off - RUT) / 0.13) ** 2)) + Math.exp(-(((off + RUT) / 0.13) ** 2)));
  let pools = 0;
  for (const [px, pz, wide] of PUDDLES) pools -= 0.075 * Math.exp(-(((x - px) / wide) ** 2) - ((z - pz) / wide / 0.7) ** 2);
  return clods - 0.012 + ruts + pools + far * 0.09 * Math.sin(x * 0.37 + z * 0.23);
}

/** The ground, its points close together where it's filmed and far apart where it isn't. */
export function lawn(): Geometry {
  const g = shapes.plane(2, 2, 128, 128).rotateX(-Math.PI / 2), { position } = g.attributes;
  const spread = (k: number): number => Math.sign(k) * (Math.abs(k) * 11 + 74 * Math.abs(k) ** 4);
  for (let i = 0; i < position.count; i++) {
    const x = spread(position.getX(i)) - 1, z = spread(position.getZ(i)) + 6;
    position.setXYZ(i, x, groundAt(x, z), z);
  }
  g.computeVertexNormals();
  const mud = new Color(0x5d4a36), wet = new Color(0x2c231b), grass = new Color(0x46572f), dry = new Color(0x776c42);
  return toned(g, (p, _up, into) => {
    const patch = valueNoise3(p.x * 0.7, 0, p.z * 0.7, 21), fine = valueNoise3(p.x * 4, 0, p.z * 4, 22);
    into.copy(grass).lerp(dry, clamp((patch - 0.5) * 2.4, 0, 0.8));
    into.lerp(mud, clamp(mudAt(p.x, p.z) * 1.5 + (fine - 0.5) * 0.9, 0, 1)).multiplyScalar(0.7 + 0.6 * fine);
    into.lerp(wet, clamp(-(p.y + 0.02) * 22, 0, 0.85));
  });
}

/** The rain standing in the ruts and hollows: flat, and all but a mirror. */
export function puddles(): Mesh {
  const water = new LitMaterial({ color: 0x1b2230, emissive: 0x1a2030, emissiveIntensity: 0.2, roughness: 0.17, metalness: 0.1, name: 'old rain' });
  const parts = PUDDLES.map(([x, z, wide]) => shapes.circle(wide * 1.25, 28).rotateX(-Math.PI / 2).scale(1, 1, 0.75).translate(x, -0.045, z));
  const mesh = new Mesh(parts[0], water);
  for (const part of parts.slice(1)) {
    const more = new Mesh(part, water);
    more.receiveShadow = true;
    mesh.add(more);
  }
  mesh.receiveShadow = true;
  mesh.name = 'old puddles';
  return mesh;
}

/** The grass, in tufts: thick at the wall's foot and the cottages', thin by the way, none in the mud. */
export function grass(g: Gather, rng: Rng, homes: readonly (readonly [number, number, number])[]): void {
  const root = new Color(0x1d2814), tips = [new Color(0x6f8244), new Color(0x8b8a4e), new Color(0x54703a)].map((c) => c);
  const BLADES = 6, tufts: { x: number; z: number; high: number }[] = [];
  for (let n = 0; n < 5800 && tufts.length < 1500; n++) {
    const x = -15 + rng() * 29, z = -4 + rng() * 25;
    if (homes.some(([hx, hz]) => Math.abs(x - hx) < 2.7 && Math.abs(z - hz) < 3.3)) continue;
    const atWall = Math.exp(-((Math.abs(z) - 0.75) ** 2) / 0.12), patch = valueNoise3(x * 0.8, 0, z * 0.8, 31);
    if (Math.abs(z) < 0.5 || rng() > (patch > 0.46 ? 0.8 : 0.12) * (1 - mudAt(x, z)) ** 2 + 0.7 * atWall * (x > -8 && x < -2 ? 0 : 1)) continue;
    tufts.push({ x, z, high: 0.09 + 0.13 * rng() + 0.12 * atWall });
  }
  const tone = new Color(), tipTone = new Color();
  g.add(slips(tufts.length * BLADES, (k, foot, tip, side) => {
    const { x, z, high } = tufts[Math.floor(k / BLADES)], a = rng() * 7, r = 0.055 * rng(), lean = 0.3 + 0.75 * rng();
    foot.set(x + Math.cos(a) * r, groundAt(x, z) - 0.01, z + Math.sin(a) * r);
    tip.set(foot.x + Math.cos(a) * lean * high, foot.y + high * (0.7 + 0.5 * rng()), foot.z + Math.sin(a) * lean * high);
    side.set(-Math.sin(a + rng()), 0, Math.cos(a));
    return { wide: 0.021 + 0.014 * rng(), tone: tone.copy(root).multiplyScalar(0.8 + rng()), tipTone: tipTone.copy(tips[k % 3]).multiplyScalar(0.6 + 0.6 * rng()) };
  }), 'grass', 0xffffff);
}

/** Pebbles trodden into the way, and stones turned up at its sides. */
export function pebbles(g: Gather, rng: Rng): void {
  for (let n = 0; n < 420; n++) {
    const z = 1.6 + rng() * 20, x = wayAt(z) + (rng() - 0.5) * (n % 3 ? 4.4 : 13), size = 0.018 + 0.05 * rng() ** 3;
    g.add(shapes.icosahedron(size, 0).scale(1.3, 0.6, 1), 'stone', [0x7d7a74, 0x5f5d5a, 0x8f8878][n % 3], put(new Mat4(), x, groundAt(x, z) + size * 0.2, z, rng() * 6));
  }
}

/** What a cottage is: its frame's measures, as `cottage` (village.ts) builds it. */
export interface Built { at: Mat4; k: number; wide: number; deep: number; high: number; head: number }

const LATH = 0x8a6c47, OAK = [0x5c4330, 0x4e3929, 0x664b35], IRON = 0x34343a;

/** The daub of its walls: stained by damp from the foot and by rain from the eaves, patched, worn. */
export function daub(w: number, h: number, d: number, hex: number, seed: number, grid: number): Geometry {
  const base = new Color(hex), damp = new Color(0x4a4233), g = shapes.box(w, h, d, Math.round(w / grid), Math.round(h / grid), Math.round(d / grid)).translate(0, h / 2, 0);
  return toned(g, (p, _up, into) => {
    const s = (p.x + p.z) + seed * 9, broad = valueNoise3(s * 0.9, p.y * 0.9, 0.5, 41), fine = valueNoise3(s * 4, p.y * 3, 0.5, 42), run = valueNoise3(s * 5, p.y * 0.4, 0.5, 43);
    into.copy(base).multiplyScalar(0.72 + 0.42 * broad + 0.16 * (fine - 0.5));
    into.lerp(damp, clamp(0.85 - p.y * (0.9 + 0.8 * broad), 0, 0.75) + clamp((run - 0.56) * 2.2 * (p.y / h), 0, 0.5));
  });
}

/** Both its end walls: posts, rails and braces, a shuttered light, and where the daub has fallen, the stones or the
 *  laths behind it; over them the gable's boards, each its own length and tone. */
export function endWalls(g: Gather, { at, k, wide, deep, high, head }: Built, rng: Rng): void {
  for (const s of [-1, 1]) {
    const x = s * (wide / 2 + 0.02);
    const beam = (tall: number, thick: number, y: number, z: number, lean = 0): void =>
      g.add(block(0.12, tall, thick, k < 4 ? 0.02 : 0), 'timber', OAK[(k + Math.round(z * 3) + 9) % 3], put(at, x, y, z, 0, lean, 0));
    for (const z of [-deep / 2 + 0.09, -deep / 6, deep / 6, deep / 2 - 0.09]) beam(high, 0.17, 0, z);
    beam(0.18, deep, high - 0.17, 0);
    beam(0.14, deep, 1.02, 0);
    for (const e of [-1, 1]) beam(1.2, 0.12, 0.04, e * (deep / 2 - 0.72), e * -0.6);
    // the light: a deep frame, its shutters to, their battens
    beam(0.1, 0.96, 1.1, 0); beam(0.1, 0.96, 1.98, 0);
    for (const e of [-1, 1]) {
      for (let b = 0; b < 3; b++) g.add(block(0.05, 0.8, 0.13, 0.012), 'timber', [0x44564e, 0x5a3a32, 0x4a4a5e][k % 3], put(at, x + s * 0.05, 1.18, e * (0.08 + b * 0.137), 0, 0, 0));
      for (const y of [1.32, 1.82]) g.add(block(0.03, 0.06, 0.4, 0.008), 'iron', IRON, put(at, x + s * 0.09, y, e * 0.22));
    }
    // where the daub is gone: field stones low down, laths higher up
    const low = -s * (deep / 2 - 0.55) * (k % 2 ? 1 : -1);
    for (let n = 0; n < 13; n++) {
      const row = Math.floor(n / 4);
      g.add(hewn(0.12, 0.15, 0.2, [0x8a8a90, 0x77736a, 0x96949a][n % 3], n + k * 31, 0.1), 'stone', 0, put(at, x - s * 0.035, 0.42 + row * 0.145, low + ((n % 4) - 1.5) * 0.2 + (row % 2) * 0.09, rng() * 0.1));
    }
    for (let n = 0; n < 7; n++) g.add(shapes.cylinder(0.014, 0.017, 0.5 + 0.25 * rng(), 5).rotateX(Math.PI / 2), 'timber', LATH, put(at, x, 1.35 + n * 0.075, -low * 0.93 + 0.08 * rng()));
    // the gable: boards standing, the odd one short or slipped, a square for the owls
    const boards = 17, w = deep / boards;
    for (let n = 0; n < boards; n++) {
      const z = (n + 0.5) * w - deep / 2, top = (head - 0.3) * (1 - Math.abs(z) / (deep / 2)) - 0.03;
      if (top < 0.12) continue;
      const foot = -0.1 - 0.12 * rng(), hole = Math.abs(z) < 0.2 ? 0.55 : 0;
      const tone = [0x57412e, 0x483424, 0x64503a, 0x3e2e22][Math.floor(rng() * 4)];
      const lay = (from: number, to: number): void => g.add(block(0.045 + 0.02 * rng(), to - from, w - 0.012, 0.01), 'timber', tone, put(at, x + s * (0.05 + 0.015 * rng()), high + from, z, 0, (rng() - 0.5) * 0.012, 0));
      if (hole) { lay(foot, 0.75); lay(0.75 + hole, top); } else lay(foot, top);
    }
    // the roof's edge boards
    const run = deep / 2 + 0.5, pitch = Math.atan2(head, run);
    for (const e of [-1, 1]) g.add(block(0.06, 0.2, Math.hypot(run, head), 0.015), 'timber', OAK[1], put(at, x + s * 0.24, high - 0.2 + head / 2, e * run / 2, 0, e * pitch, 0));
  }
}

/** Straw over the thatch's coats, its eaves ragged, its ridge pinned with hazel. `thick`: a share of the whole. */
export function straw(g: Gather, { at, wide, deep, high, head }: Built, rng: Rng, thick: number): void {
  const run = deep / 2 + 0.55, slope = Math.hypot(run, head), pitch = Math.atan2(head, run), tone = new Color(), tipTone = new Color();
  const tones = [0x8f7c52, 0x6b5b3b, 0xa08c5e, 0x575037].map((hex) => new Color(hex));
  for (const s of [-1, 1]) {
    const on = (x: number, down: number, over: number, into: Vec3): Vec3 =>
      into.set(x, high - 0.12 + head - down * Math.sin(pitch) + 0.27 + over * Math.cos(pitch), s * (down * Math.cos(pitch) + over * Math.sin(pitch)));
    const n = Math.round(1000 * thick), fringe = Math.round(260 * thick);
    g.add(slips(n + fringe, (k, foot, tip, side) => {
      const x = (rng() - 0.5) * (wide + 0.95), eave = k >= n;
      // (each coat's straw starts over the last one's: its foot tucked in, its tip lifted off)
      const down = eave ? slope - 0.05 * rng() : Math.floor(rng() * 7) * (slope / 7) + rng() * 0.32, long = eave ? 0.12 + 0.16 * rng() : 0.3 + 0.36 * rng();
      on(x, down, eave ? -0.12 * rng() : 0.075 + 0.02 * rng(), foot);
      on(x + (rng() - 0.5) * 0.13, down + long, eave ? -0.05 - 0.2 * rng() : 0.1 + 0.05 * rng(), tip);
      side.set(s, 0, 0);
      tone.copy(tones[k % 4]).multiplyScalar(0.55 + 0.3 * rng());
      return { wide: 0.05 + 0.055 * rng(), tone, tipTone: tipTone.copy(tones[(k + 1) % 4]).multiplyScalar(0.8 + 0.55 * rng()) };
    }), 'straw', 0xffffff, at.clone());
    // hazel rods along the ridge's skirt, and the spars crossed between them
    for (const down of [0.32, 0.72]) g.add(shapes.cylinder(0.016, 0.016, wide + 0.8, 5).rotateZ(Math.PI / 2), 'timber', LATH, at.clone().multiply(new Mat4().makeTranslation(...on(0, down, 0.15, new Vec3()).toArray())));
    const spars = Math.round((wide + 0.8) / 0.42);
    for (let k = 0; k < spars; k++) {
      const p = on((k + 0.5) * 0.42 - (wide + 0.8) / 2, 0.52, 0.155, new Vec3());
      g.add(shapes.cylinder(0.011, 0.011, 0.56, 4).rotateZ(k % 2 ? 0.75 : -0.75).rotateX(s * (Math.PI / 2 - pitch) * -1), 'timber', LATH, at.clone().multiply(new Mat4().makeTranslation(p.x, p.y, p.z)));
    }
  }
}

/** A barrel, hooped, its foot at the origin. */
function barrel(g: Gather, at: Mat4, tone: number): void {
  const side = [[0.2, 0], [0.245, 0.2], [0.255, 0.38], [0.245, 0.56], [0.2, 0.76], [0.18, 0.76], [0.18, 0.7], [0, 0.7]] as const;
  g.add(shapes.lathe(side.map(([r, y]) => new Vec2(r, y)), 16), 'timber', tone, at.clone());
  for (const [y, r] of [[0.1, 0.225], [0.24, 0.252], [0.52, 0.252], [0.66, 0.225]]) g.add(shapes.cylinder(r + 0.004, r + 0.004, 0.045, 16, 1, true), 'iron', IRON, put(at, 0, y, 0));
}

/** What stands by a cottage's walls: cut wood, a barrel, a trough, a wheel, tools, bundles hung under the eaves. */
export function yard(g: Gather, { at, k, wide, deep, high }: Built, rng: Rng, flat: boolean): void {
  const face = deep / 2 + 0.06, end = (k % 2 ? -1 : 1) * (wide / 2 + 0.3);
  // (the way's side of its door: a barrel, and a bench with a pail)
  // (at the first cottage by its far corner alone: at the near one a barrel or a bench stood in the captain's shot)
  barrel(g, put(at, (flat ? -1 : 1) * (wide / 2 - 0.42), 0, face + 0.32, rng() * 6), 0x6b4d33);
  if (!flat) {
    g.add(block(1.05, 0.07, 0.28, 0.015), 'timber', OAK[2], put(at, -wide / 3, 0.42, face + 0.24));
    for (const e of [-0.42, 0.42]) g.add(block(0.07, 0.42, 0.24, 0.01), 'timber', OAK[1], put(at, -wide / 3 + e, 0, face + 0.24));
    g.add(shapes.cylinder(0.13, 0.1, 0.24, 12, 1, true), 'timber', 0x7a5a3c, put(at, -wide / 3 + 0.3, 0.61, face + 0.24));
  }
  // herbs and onions drying under the eaves
  for (let n = 0; n < 7; n++) {
    const x = (n - 3) * wide / 8.5;
    if (Math.abs(x) < 0.8) continue;
    g.add(shapes.cone(0.07, 0.34, 6).rotateX(Math.PI), n % 2 ? 'thatch' : 'leaves', n % 2 ? 0xa8622e : 0x5b6b3a, put(at, x, high - 0.42, face + 0.12, rng()));
  }
  if (flat) {
    // (folk stand along this wall: only what hangs on it)
    g.add(shapes.torus(0.46, 0.04, 6, 24), 'timber', OAK[1], put(at, end - Math.sign(end) * 0.17, 0.6, -1.45, Math.PI / 2, 0, 0));
    for (let n = 0; n < 4; n++) g.add(block(0.86, 0.05, 0.04, 0.01), 'timber', OAK[2], put(at, end - Math.sign(end) * 0.17, 0.575, -1.45, Math.PI / 2, 0, n * Math.PI / 4));
    return;
  }
  // cut wood under the end wall's eaves, its ends pale
  for (let row = 0; row < 6; row++) for (let n = 0; n < 11 - (row % 2); n++) {
    const r = 0.075 + 0.02 * rng(), z = 0.45 + (n + (row % 2) / 2) * 0.165, log = put(at, end + 0.03 * (rng() - 0.5), 0.09 + row * 0.148, z - deep / 2 + 0.1);
    g.add(shapes.cylinder(r, r, 0.44, 7, 1, true).rotateZ(Math.PI / 2), 'timber', 0x4a3727, log);
    for (const e of [-1, 1]) g.add(shapes.circle(r, 7).rotateY(e * Math.PI / 2).translate(e * 0.222, 0, 0), 'timber', 0xa78457, log);
  }
  for (const z of [0.36, 2.38]) g.add(block(0.4, 1.05, 0.06, 0.012), 'timber', OAK[1], put(at, end, 0, z - deep / 2));
  // a rake and a spade left against the wall
  for (const [n, z] of [1.1, 1.5].entries()) {
    const lean = put(at, end + Math.sign(end) * 0.1, 0, z, 0, 0, Math.sign(end) * 0.17);
    g.add(shapes.cylinder(0.018, 0.02, 1.75, 6).translate(0, 0.9, 0), 'timber', LATH, lean);
    if (n) g.add(block(0.03, 0.3, 0.2, 0.01), 'iron', IRON, lean);
    else for (let t = 0; t < 7; t++) g.add(shapes.cylinder(0.008, 0.008, 0.12, 4).translate(0.05, 1.74, (t - 3) * 0.055), 'timber', LATH, lean);
  }
}

/** A run of wattle: stakes, and hazel woven between them, sagging and gapped. */
export function wattle(g: Gather, from: readonly [number, number], to: readonly [number, number], rng: Rng): void {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]), at = put(new Mat4(), from[0], 0, from[1], Math.atan2(from[1] - to[1], to[0] - from[0]));
  const stakes = Math.round(long / 0.42);
  for (let n = 0; n <= stakes; n++) g.add(shapes.cylinder(0.022, 0.03, 1 + 0.2 * rng(), 6).translate(0, 0.5, 0), 'timber', OAK[n % 3], put(at, n * long / stakes, -0.05, 0, 0, (rng() - 0.5) * 0.12, (rng() - 0.5) * 0.08));
  for (let row = 0; row < 11; row++) for (let n = 0; n < stakes; n++) {
    if (rng() < 0.05 + row * 0.012) continue;
    const side = (n + row) % 2 ? 1 : -1;
    g.add(shapes.cylinder(0.013, 0.016, long / stakes + 0.1, 5).rotateZ(Math.PI / 2), 'timber', [LATH, 0x6d5539, 0x7f6544][row % 3], put(at, (n + 0.5) * long / stakes, 0.1 + row * 0.075, side * 0.028, side * 0.07, 0, (rng() - 0.5) * 0.09));
  }
}

/** The gate's iron, on the leaves' own node: strap hinges running to a point, rows of nails, a bar and its hooks. */
export function gateIron(g: Gather): void {
  const plain = new Mat4();
  for (const s of [-1, 1]) for (const y of [0.78, 2.78]) for (const z of [-0.2, 0.09]) {
    g.add(shapes.box(1.02, 0.1, 0.022).translate(-s * 0.51, 0, 0), 'iron', IRON, put(plain, s * 1.33, y, z));
    g.add(shapes.cone(0.1, 0.24, 4).rotateZ(s * Math.PI / 2).scale(1, 1, 0.16), 'iron', IRON, put(plain, s * 0.24, y, z));
    for (const e of [-1, 1]) g.add(shapes.torus(0.07, 0.014, 5, 12, 4).rotateZ(e), 'iron', IRON, put(plain, s * 0.42, y + e * 0.1, z));
  }
  for (let row = 0; row < 7; row++) for (let n = 0; n < 8; n++) g.add(shapes.sphere(0.026, 6, 4), 'iron', 0x4a4a52, put(plain, -1.19 + n * 0.34, 0.35 + row * 0.5, -0.04));
  g.add(block(2.75, 0.17, 0.13, 0.03), 'timber', 0x6a4c33, put(plain, 0, 1.62, 0.14));
  for (const x of [-1.05, 0, 1.05]) g.add(block(0.09, 0.3, 0.2, 0.015), 'iron', IRON, put(plain, x, 1.55, 0.12));
}

/** On the wall that stands: braces under the walk, the watch's spears and barrels, a ladder up, the village's own blue
 *  hung from the walk, its hem in rags. */
export function wallKept(g: Gather, rng: Rng, foot: number): void {
  const flat = new Mat4();
  for (let i = 0; i < 6; i++) for (const e of [-1, 1]) g.add(block(0.1, 0.95, 0.1, 0.015), 'timber', OAK[1], put(flat, foot + 0.3 + i * 2 + e * 0.02, 1.62, 1.45, 0, 0, e * 0.8));
  for (const s of [-1, 1]) g.add(block(0.07, 3.3, 0.09, 0.012), 'timber', OAK[2], put(flat, 5.2 + s * 0.24, 0, 2.7, 0, -0.36, 0));
  for (let r = 0; r < 9; r++) g.add(shapes.cylinder(0.022, 0.022, 0.5, 6).rotateZ(Math.PI / 2), 'timber', LATH, put(flat, 5.2, 0.28 + r * 0.32, 2.62 - r * 0.119));
  for (const [x, z] of [[3.3, 1.9], [3.85, 1.75], [3.5, 2.4]]) barrel(g, put(flat, x, 0, z, rng() * 6), 0x664931);
  for (let n = 0; n < 6; n++) {
    const at = put(flat, 7 + n * 0.16, 0, 2.05 + 0.05 * (n % 2), 0, -0.24 - 0.02 * n, 0.03 * (n - 3));
    g.add(shapes.cylinder(0.016, 0.019, 2.2, 6).translate(0, 1.1, 0), 'timber', LATH, at);
    g.add(shapes.cone(0.035, 0.24, 4).scale(1, 1, 0.4).translate(0, 2.3, 0), 'iron', 0x7d828a, at);
  }
  for (const [n, x] of [4.2, 8.4].entries()) hung(g, x, rng, n);
}

/** A length of the village's cloth hung from the walk: folds, a horn sewn on it, a torn hem. */
function hung(g: Gather, x: number, rng: Rng, n: number): void {
  const cloth = shapes.plane(0.78, 1.35, 13, 14), { position } = cloth.attributes, tears = Array.from({ length: 14 }, () => rng() ** 2 * 0.34);
  for (let i = 0; i < position.count; i++) {
    const u = position.getX(i), v = position.getY(i), low = clamp(0.5 - v / 1.35, 0, 1), k = Math.round((u / 0.78 + 0.5) * 13);
    position.setXYZ(i, u * (1 - 0.06 * low), v + (low > 0.9 ? tears[k] : 0), 0.035 * Math.sin(u * 21 + n) * (0.3 + low) + 0.02 * Math.sin(v * 5));
  }
  cloth.computeVertexNormals();
  const blue = new Color(0x2f4d80), gold = new Color(0xc79a3e), grime = new Color(0x2a2a2c);
  g.add(toned(cloth, (p, _up, into) => {
    const horn = Math.abs(Math.hypot(p.x + 0.02, p.y - 0.14) - 0.17) < 0.045 && p.y < 0.2;
    into.copy(horn || Math.abs(Math.abs(p.x) - 0.33) < 0.03 ? gold : blue).lerp(grime, clamp(0.25 - p.y * 0.5, 0, 0.6)).multiplyScalar(0.75 + 0.5 * valueNoise3(p.x * 8, p.y * 8, n, 51));
  }), 'cloth', 0xffffff, put(new Mat4(), x, 1.72, 1.6));
}

/** What came down with the wall: stones broken small, dust of them, the walk's boards snapped, its posts leaning. On a node
 *  of its own, for once the wall has fallen. */
export function wreckage(g: Gather, rng: Rng): void {
  const flat = new Mat4();
  for (let n = 0; n < 130; n++) {
    const x = -5.2 + (rng() + rng() + rng() - 1.5) * 4.2, z = 0.5 + rng() ** 1.6 * 3.9, size = 0.07 + 0.3 * rng() ** 2.6 * (z > 3 ? 0.5 : 1);
    g.add(hewn(size * 1.3, size * 0.8, size, [0x8a8a90, 0x77787f, 0x96949a, 0x6b6d75][n % 4], n + 400, size * 0.4), 'stone', 0, put(flat, x, groundAt(x, z) - size * 0.14, z, rng() * 6, (rng() - 0.5) * 0.5, (rng() - 0.5) * 0.5));
  }
  for (let n = 0; n < 11; n++) {
    const x = -7.6 + n * 0.5 + rng() * 0.4, z = 1.7 + rng() * 1.5;
    g.add(broken(0.85 + 0.8 * rng(), 0.17 + 0.05 * rng(), 0.05, rng), 'timber', n % 2 ? 0x6a5038 : 0x59422e, put(flat, x, 0.12 + 0.3 * rng(), z, rng() * 6.3, 0.1 * rng(), 0.1 + 0.5 * rng()));
  }
  for (const [x, turn, lean] of [[-8.3, 0.4, 1.05], [-6.2, -0.6, 0.72], [-3.1, 2.5, 0.5]]) g.add(broken(1.75, 0.16, 0.16, rng), 'timber', 0x4e3a29, put(flat, x, -0.05, 1.7, turn, 0, lean));
}

/** how bright its face is: any brighter, the grade pressed its light and its seas into one grey */
const MOONLIT = 0.8;

/** The moon low over the wood, as a boy remembers it: too large, its seas and craters on it, and its glow. */
export function bigMoon(): { node: Node; place(dir: Vec3, shown: boolean): void } {
  const size = 256, canvas = canvasOf(size), ctx = ctx2d(canvas), image = ctx.createImageData(size, size), pits: [number, number, number][] = [];
  const rng = mulberry(61);
  for (let n = 0; n < 34; n++) pits.push([(rng() - 0.5) * 1.8, (rng() - 0.5) * 1.8, 0.018 + 0.075 * rng() ** 3]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = (x + 0.5) / size * 2 - 1, v = (y + 0.5) / size * 2 - 1, r = Math.hypot(u, v), i = (y * size + x) * 4;
    const seas = 0.55 * valueNoise3(u * 1.9 + 3, v * 1.9, 0.5, 62) + 0.3 * valueNoise3(u * 4.5, v * 4.5, 0.5, 63) + 0.15 * valueNoise3(u * 11, v * 11, 0.5, 64);
    let light = 1 - 0.5 * clamp((seas - 0.5) * 4, 0, 1) + 0.12 * (valueNoise3(u * 26, v * 26, 0.5, 65) - 0.5);
    for (const [px, py, wide] of pits) {
      const d = Math.hypot(u - px, v - py) / wide;
      if (d < 1.5) light += d < 0.85 ? -0.06 : 0.07 * (1 - Math.abs(d - 1) / 0.5);
    }
    light *= 0.62 + 0.38 * Math.sqrt(Math.max(0, 1 - Math.min(1, r) ** 2));
    image.data.set([255 * light, 234 * light, 200 * light, 255 * clamp((1 - r) * size / 3, 0, 1)].map((c) => clamp(c, 0, 255)), i);
  }
  ctx.putImageData(image, 0, 0);
  const face = textureFromCanvas(canvas);
  const disc = new Mesh(shapes.circle(23, 64), moonFaceMaterial(face, MOONLIT));
  disc.name = 'old moon';
  const node = new Node();
  node.add(disc);
  return {
    node,
    place(dir, shown) {
      node.visible = shown;
      node.position.copy(dir).multiplyScalar(140);
      node.lookAt(0, 2, 6);
    },
  };
}
