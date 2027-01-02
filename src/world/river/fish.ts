// The river's fish (from Kenneth: "fish in water need work, they should be scared of your steps, also their animation is
// broken, laggy and way too quick... need better model for fishes, add some variety"): brown trout holding their places
// against the current, three of which leap, perch in the slack by the banks, a shoal of dace, minnows in the shallows
// and one pike. Where each holds goes by the village's one clock (net/villageLink.ts), and it bolts from the steps of any
// hero, so a party sees the same fish do the same with nothing sent. Its tail beats as hard as it swims through the
// water: hardly at rest, quick as it bolts. All one mesh, a matrix's worth of numbers a fish (engine/looks/fish.ts).
import { DoubleSide, InstancedGeometry, LitMaterial, Mesh, Node, floats } from '../../engine/api/index.ts';
import { G } from '../../state';
import { rustLook } from '../../engine/custom';
import { fishLook } from '../../engine/looks/fish';
import type { Breaks } from '../../engine/looks/river';
import { seeThrough } from '../../core/seeThrough';
import { wade } from '../../core/sounds/wade';
import { heroesOutdoors, villageClock } from '../../net/villageLink';
import { mulberry } from '../../util';
import { wayHeight, RIVER, WATER_GATES } from '../villageLand';
import type { River } from '../riverLife';
import { STEP, nearestOfRiver, ripple, splash } from './water';

// --- what they're made of ---------------------------------------------------------------------------------------------

type Kind = 'trout' | 'perch' | 'dace' | 'pike' | 'minnow';
/** a kind's body, nose to tail: how far along it (0.5 its nose, -0.4 where its tail begins), its back over and its belly
 *  under its middle, and how wide it is, all shares of its length */
type Station = readonly [along: number, back: number, belly: number, wide: number];
/** a fin: its points along and up the body, and out of its side for a pair */
type Fin = { at: readonly (readonly [number, number])[]; out?: number };
interface Shape { body: readonly Station[]; fins: readonly Fin[] }

const SHAPES: Record<Kind, Shape> = {
  trout: {
    body: [[0.5, 0.004, 0.012, 0.014], [0.475, 0.03, 0.03, 0.05], [0.42, 0.056, 0.05, 0.084], [0.34, 0.078, 0.072, 0.108], [0.22, 0.096, 0.094, 0.122], [0.08, 0.1, 0.1, 0.122], [-0.06, 0.09, 0.09, 0.108], [-0.18, 0.07, 0.068, 0.082], [-0.28, 0.05, 0.048, 0.054], [-0.36, 0.04, 0.038, 0.032], [-0.42, 0.045, 0.043, 0.014]],
    fins: [
      { at: [[-0.4, 0.03], [-0.44, 0.075], [-0.53, 0.118], [-0.545, 0.05], [-0.52, 0], [-0.545, -0.05], [-0.53, -0.118], [-0.44, -0.075], [-0.4, -0.03]] },
      { at: [[0.12, 0.094], [0.08, 0.17], [0.02, 0.175], [-0.05, 0.128], [-0.06, 0.086]] },
      { at: [[-0.24, 0.052], [-0.29, 0.09], [-0.31, 0.078], [-0.295, 0.044]] },
      { at: [[-0.17, -0.064], [-0.21, -0.13], [-0.27, -0.118], [-0.28, -0.044]] },
      { at: [[0.27, -0.045], [0.19, -0.075], [0.12, -0.085], [0.15, -0.05]], out: 0.12 },
      { at: [[0.02, -0.09], [-0.04, -0.12], [-0.08, -0.115], [-0.05, -0.085]], out: 0.05 },
    ],
  },
  perch: {
    body: [[0.5, 0, 0.014, 0.016], [0.465, 0.04, 0.036, 0.056], [0.4, 0.088, 0.066, 0.094], [0.31, 0.134, 0.09, 0.118], [0.19, 0.158, 0.106, 0.128], [0.05, 0.146, 0.104, 0.118], [-0.09, 0.112, 0.086, 0.094], [-0.21, 0.074, 0.062, 0.064], [-0.3, 0.048, 0.044, 0.04], [-0.37, 0.04, 0.038, 0.022], [-0.42, 0.046, 0.044, 0.01]],
    fins: [
      { at: [[-0.4, 0.03], [-0.47, 0.1], [-0.55, 0.122], [-0.52, 0.04], [-0.5, 0], [-0.52, -0.04], [-0.55, -0.122], [-0.47, -0.1], [-0.4, -0.03]] },
      { at: [[0.27, 0.142], [0.25, 0.225], [0.2, 0.262], [0.14, 0.258], [0.07, 0.226], [0, 0.17], [-0.02, 0.128]] },
      { at: [[-0.05, 0.12], [-0.07, 0.2], [-0.14, 0.17], [-0.2, 0.082]] },
      { at: [[-0.12, -0.08], [-0.16, -0.16], [-0.23, -0.13], [-0.25, -0.055]] },
      { at: [[0.24, -0.04], [0.16, -0.05], [0.1, -0.075], [0.15, -0.06]], out: 0.12 },
      { at: [[0.18, -0.104], [0.11, -0.18], [0.05, -0.165], [0.08, -0.104]], out: 0.04 },
    ],
  },
  dace: {
    body: [[0.5, 0.004, 0.008, 0.012], [0.47, 0.03, 0.028, 0.046], [0.4, 0.058, 0.054, 0.076], [0.28, 0.084, 0.082, 0.094], [0.12, 0.096, 0.1, 0.098], [-0.04, 0.086, 0.088, 0.086], [-0.18, 0.062, 0.06, 0.062], [-0.29, 0.042, 0.04, 0.038], [-0.37, 0.034, 0.032, 0.02], [-0.42, 0.04, 0.038, 0.01]],
    fins: [
      { at: [[-0.4, 0.028], [-0.47, 0.085], [-0.57, 0.135], [-0.5, 0.03], [-0.475, 0], [-0.5, -0.03], [-0.57, -0.135], [-0.47, -0.085], [-0.4, -0.028]] },
      { at: [[0.06, 0.092], [0.02, 0.185], [-0.03, 0.16], [-0.07, 0.08]] },
      { at: [[-0.13, -0.068], [-0.18, -0.14], [-0.22, -0.11], [-0.25, -0.046]] },
      { at: [[0.27, -0.04], [0.19, -0.065], [0.14, -0.07], [0.18, -0.045]], out: 0.1 },
    ],
  },
  pike: {
    body: [[0.5, -0.004, 0.012, 0.03], [0.46, 0.006, 0.018, 0.046], [0.4, 0.018, 0.026, 0.05], [0.33, 0.04, 0.04, 0.062], [0.24, 0.056, 0.054, 0.078], [0.08, 0.062, 0.062, 0.084], [-0.1, 0.06, 0.06, 0.078], [-0.23, 0.052, 0.05, 0.062], [-0.32, 0.036, 0.034, 0.038], [-0.39, 0.028, 0.026, 0.02], [-0.43, 0.032, 0.03, 0.01]],
    fins: [
      { at: [[-0.41, 0.022], [-0.46, 0.065], [-0.53, 0.092], [-0.505, 0.03], [-0.49, 0], [-0.505, -0.03], [-0.53, -0.092], [-0.46, -0.065], [-0.41, -0.022]] },
      { at: [[-0.2, 0.052], [-0.23, 0.12], [-0.3, 0.115], [-0.33, 0.034]] },
      { at: [[-0.21, -0.05], [-0.25, -0.112], [-0.31, -0.105], [-0.33, -0.032]] },
      { at: [[0.24, -0.035], [0.19, -0.05], [0.15, -0.055], [0.18, -0.035]], out: 0.07 },
      { at: [[0.02, -0.06], [-0.03, -0.085], [-0.07, -0.08], [-0.04, -0.055]], out: 0.05 },
    ],
  },
  minnow: {
    body: [[0.5, 0.004, 0.008, 0.02], [0.45, 0.042, 0.038, 0.07], [0.34, 0.074, 0.07, 0.1], [0.14, 0.086, 0.09, 0.104], [-0.08, 0.07, 0.072, 0.08], [-0.26, 0.044, 0.042, 0.044], [-0.4, 0.032, 0.03, 0.014]],
    fins: [
      { at: [[-0.38, 0.02], [-0.55, 0.11], [-0.48, 0], [-0.55, -0.11], [-0.38, -0.02]] },
      { at: [[0.04, 0.08], [-0.01, 0.15], [-0.08, 0.07]] },
    ],
  },
};
const KINDS = Object.keys(SHAPES) as Kind[];

/** What a fish is and where it lives: how long it is (m), the point of the river it holds at (m down it) and how far
 *  across, how far it ranges either way and how long that takes it (s), how deep, how often it leaps (s; 0: never). */
interface Fish {
  kind: Kind; long: number; s: number; off: number; range: number; round: number; deep: number; leaps: number; turn: number;
  /** how far it has bolted from its place, down the river and across it, and how fast it goes (m, m/s) */
  ds: number; doff: number; vs: number; voff: number;
  /** how long since it was last frightened (s), where it was last, which way it faces, its tail's round, how hard it beats, how it's bent */
  calm: number; was: { s: number; off: number } | null; facing: number; phase: number; beat: number; bend: number;
  /** 1 while it's out of the water in a leap, 2 while it's up at the top for a fly; how far on a leap has brought it (m) */
  rose: number; on: number;
}

/** Every fish as the river's own dice have it. */
function stocked(river: River, gates: readonly [number, number]): Fish[] {
  const rng = mulberry(3307), out: Fish[] = [], from = gates[0] + 2.2, to = gates[1] - 2.2;
  const add = (kind: Kind, long: number, s: number, off: number, range: number, round: number, deep: number, leaps = 0): void => {
    out.push({ kind, long, s: Math.min(to, Math.max(from, s)), off, range, round, deep, leaps, turn: rng(), ds: 0, doff: 0, vs: 0, voff: 0, calm: 99, was: null, facing: 0, phase: rng() * 6.28, beat: 0, bend: 0, rose: 0, on: 0 });
  };
  const share = (at: number): number => from + (to - from) * at;
  // (the leapers, each where there's room and someone may see it: by the bridge, by the farm's planks, under the library)
  for (const [at, every] of [[0.36, 17], [0.52, 23], [0.7, 29]]) add('trout', 0.6 + rng() * 0.08, share(at), 0, 0.7, 34, 0.12, every);
  for (let k = 0; k < 7; k++) add('trout', 0.38 + rng() * 0.24, share(0.05 + 0.9 * (k + rng() * 0.7) / 7), (rng() - 0.5) * 1.5, 0.5 + rng() * 1.2, 26 + rng() * 26, 0.15 + rng() * 0.05);
  // (perch, three or four together in the slack by a bank)
  for (const [at, side] of [[0.16, 1], [0.61, -1], [0.88, 1]]) for (let k = 0; k < 3; k++) add('perch', 0.26 + rng() * 0.1, share(at) + k * 0.42 + rng() * 0.3, side * (0.72 + rng() * 0.35), 1.4, 48 + k * 3, 0.14 + rng() * 0.04);
  for (let k = 0; k < 11; k++) add('dace', 0.2 + rng() * 0.06, share(0.44) + (rng() - 0.5) * 1.7, (rng() - 0.5) * 1.1, 5.5, 74, 0.1 + rng() * 0.07);
  for (const [at, side] of [[0.27, -1], [0.79, 1]]) for (let k = 0; k < 7; k++) add('minnow', 0.085 + rng() * 0.03, share(at) + (rng() - 0.5) * 0.9, side * (0.95 + rng() * 0.3), 1.1, 31, 0.05 + rng() * 0.04);
  add('pike', 0.95, share(0.935), -0.55, 2.4, 96, 0.17);
  void river;
  return out;
}

/** The fish as one mesh, each as it's made at its nose-to-tail along x: `uv` which it is and how far along its body
 *  (0.5 its nose), its colour its kind, whether it's fin, and how far round to its back (0 its belly, 1 its back). */
function schooled(fish: readonly Fish[]): InstancedGeometry {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], colour: number[] = [], index: number[] = [];
  fish.forEach(({ kind, long }, n) => {
    const { body, fins } = SHAPES[kind], small = kind === 'minnow', sides = small ? 7 : 12, type = KINDS.indexOf(kind) / 8;
    const put = (x: number, y: number, z: number, ny: number, nz: number, fin: number, round: number): number => {
      at.push(x * long, y * long, z * long);
      normal.push(0, ny, nz);
      uv.push(n, x);
      colour.push(type, fin, round);
      return at.length / 3 - 1;
    };
    let before: number[] = [];
    body.forEach(([x, back, belly, wide], k) => {
      const ring: number[] = [];
      for (let s = 0; s < sides; s++) {
        const a = s / sides * 6.28319, u = Math.sin(a), o = Math.cos(a);
        ring.push(put(x, u > 0 ? u * back : u * belly, Math.sign(o) * Math.abs(o) ** 0.88 * wide / 2, u, o, 0, u * 0.5 + 0.5));
      }
      if (k) for (let s = 0; s < sides; s++) { const m = (s + 1) % sides; index.push(before[s], ring[s], before[m], before[m], ring[s], ring[m]); }
      else for (let s = 2; s < sides; s++) index.push(ring[0], ring[s - 1], ring[s]);
      before = ring;
    });
    for (const { at: points, out } of fins) for (const side of out === undefined ? [0] : [-1, 1]) {
      const root = points[0][0], edge = points.map(([x, y]) => put(x, y, side * (0.045 + (out ?? 0) * Math.min(1, Math.max(0, (root - x) / 0.12))), out ? 0.8 : 0.15, side || 0.9, 1, y > 0 ? 0.8 : 0.3));
      for (let k = 2; k < edge.length; k++) index.push(edge[0], edge[k - 1], edge[k]);
    }
  });
  // (one instance of itself: only what counts its own may read a list of rows as it's drawn)
  const g = new InstancedGeometry();
  g.instanceCount = 1;
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('normal', floats(normal, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setAttribute('color', floats(colour, 3));
  g.setIndex(index);
  g.computeBoundingSphere();
  g.boundingSphere!.center.set(-31, 0, -5);
  g.boundingSphere!.radius = 46;
  return g;
}

// --- how they go ------------------------------------------------------------------------------------------------------

/** how near a step frightens one (m): in the water with it, and on the bank; a hero who stands
 *  still, by contrast; and further off the faster he comes (m for each m/s) */
const SCARED = { wading: 2.3, bank: 1.6, still: 0.6, haste: 0.24 };
/** how fast it bolts and how quickly it gets there (m/s, s), how long it stays off (s), how fast it comes back (m/s) */
const BOLTS = 4.4, OFF_AT = 0.1, STAYS = 5, RETURNS = 0.34;
/** the current it swims against (m/s) */
const CURRENT = 0.42;
/** a leap: how long it's out of the water (s), how far up and along (m) */
const LEAP = { lasts: 0.72, high: 0.52, along: 0.75 };
/** the most a fish is told of from (m): past it the river's fish wait as they are */
const SEEN = 34;

export class School {
  readonly mesh: Mesh;
  private readonly fish: Fish[];
  private readonly rows: Float32Array;
  private readonly gates: readonly [number, number];
  private clock = NaN;

  constructor(private readonly river: River, private readonly stones: readonly Breaks[]) {
    this.gates = gatesDown();
    this.fish = stocked(river, this.gates);
    this.rows = new Float32Array(this.fish.length * 16);
    const m = new LitMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.32, side: DoubleSide });
    this.mesh = new Mesh(schooled(this.fish), rustLook(seeThrough(m, 'prop'), fishLook(this.rows)));
    this.mesh.name = 'fish';
    this.mesh.receiveShadow = true;
    // (its shader sets them about the river: read where they're made, at the village's middle, the cull of what stands
    // behind the hall and the cottages left them all out, `world/doorways.ts`)
    this.mesh.frustumCulled = false;
    this.mesh.userData.noMerge = this.mesh.userData.noBake = true;
    for (let k = 0; k < 40; k++) this.go(0.05, []);
  }

  /** Where (s m down it, off m across) is, and the way the river runs there. */
  private at(s: number, off: number): { x: number; z: number; way: { x: number; y: number }; k: number } {
    const f = Math.min(this.river.points - 2, Math.max(0, s / STEP)), k = Math.floor(f), t = f - k, a = this.river.at(k, off), b = this.river.at(k + 1, off);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, way: this.river.way(k), k };
  }

  /** The fish's frame. */
  update(dt: number): void {
    const { x, z } = G.player.pos, { off } = nearestOfRiver(x, z);
    this.mesh.visible = off <= SEEN;
    if (off > SEEN && Number.isFinite(this.clock)) return;
    this.go(Math.min(dt, 0.1), heroesOutdoors().map((p) => ({ x: p.pos.x, z: p.pos.z, fast: Math.hypot(p.vel.x, p.vel.z), ...nearestOfRiver(p.pos.x, p.pos.z) })).filter((h) => h.off < 3.4));
  }

  private go(dt: number, heroes: readonly { x: number; z: number; fast: number; k: number; off: number }[]): void {
    const t = this.clock = villageClock();
    this.fish.forEach((f, n) => this.swims(f, n, dt, t, heroes));
  }

  private swims(f: Fish, n: number, dt: number, t: number, heroes: readonly { x: number; z: number; fast: number; k: number; off: number }[]): void {
    // (where it would hold: ranging slowly up and down its reach and a little across, as the village's clock has it)
    const seed = n * 2.399, round = t * 6.28319 / f.round + (f.kind === 'dace' || f.kind === 'minnow' || f.kind === 'perch' ? f.round : seed);
    let s = f.s + f.range * (0.8 * Math.sin(round) + 0.2 * Math.sin(round * 2.7 + seed)) + 0.1 * Math.sin(t * 0.23 + seed);
    let off = f.off + 0.16 * Math.sin(t * 0.17 + seed * 2.1) + 0.05 * Math.sin(t * 0.41 + seed);
    const here = this.at(s + f.ds, off + f.doff);
    // (bolting from whoever steps near: off along the river, and across it away from him)
    f.calm += dt;
    let ps = 0, po = 0;
    for (const h of heroes) {
      const dx = here.x - h.x, dz = here.z - h.z, d = Math.hypot(dx, dz), reach = h.fast < 0.35 ? SCARED.still : (h.off < 1.5 ? SCARED.wading : SCARED.bank) + h.fast * SCARED.haste;
      if (d > reach) continue;
      const along = dx * here.way.x + dz * here.way.y, across = -dx * here.way.y + dz * here.way.x, much = 1.25 - d / reach;
      // (whichever way is quicker out of his: on ahead of him, or aside to let him by)
      ps += ((along >= 0 ? 1 : -1) + along / (d + 0.2) * 0.4) * much;
      po += (across >= 0 ? 1 : -1) * Math.max(0.35, 1.1 - Math.abs(across)) * much;
    }
    const scare = Math.hypot(ps, po);
    if (scare > 0) {
      const fast = BOLTS * (0.45 + 0.55 * Math.min(1, scare)) * (f.long < 0.27 ? 0.7 : 1), k = 1 - Math.exp(-dt / OFF_AT);
      f.vs += (ps / scare * fast - f.vs) * k;
      f.voff += (po / scare * fast * 0.8 - f.voff) * k;
      f.calm = 0;
    } else if (f.calm < STAYS) {
      const k = Math.exp(-dt * 1.7);
      f.vs *= k;
      f.voff *= k;
    } else {
      // (and back to its place, in its own time)
      const left = Math.hypot(f.ds, f.doff), fast = Math.min(RETURNS, left * 0.5), k = 1 - Math.exp(-dt / 0.8);
      f.vs += ((left > 1e-3 ? -f.ds / left * fast : 0) - f.vs) * k;
      f.voff += ((left > 1e-3 ? -f.doff / left * fast : 0) - f.voff) * k;
    }
    f.ds += f.vs * dt;
    f.doff += f.voff * dt;
    s += f.ds;
    off += f.doff;
    // (kept in the river: between the gates, off its banks, round its great stones)
    const lo = this.gates[0] + 0.9, hi = this.gates[1] - 0.9;
    if (s < lo) { f.ds += lo - s; s = lo; f.vs = Math.max(0, f.vs); }
    if (s > hi) { f.ds -= s - hi; s = hi; f.vs = Math.min(0, f.vs); }
    const k = Math.round(Math.min(this.river.points - 1, s / STEP)), keeps = 0.16 + f.long * 0.32, left = -Math.max(0.1, this.river.edge(k, -1) - keeps), right = Math.max(0.1, this.river.edge(k, 1) - keeps);
    const held = Math.min(right, Math.max(left, off));
    f.doff += held - off;
    off = held;
    let { x, z, way } = this.at(s, off);
    for (const one of this.stones) {
      const dx = x - one.x, dz = z - one.z, d = Math.hypot(dx, dz), room = one.r + 0.1 + f.long * 0.2;
      if (d < room && d > 1e-3) { x += dx / d * (room - d); z += dz / d * (room - d); }
    }
    this.lays(f, n, dt, t, s, off, x, z, way, seed);
  }

  /** Keep a whole fish clear of both decks, the bank and rocks, including its nose and tail. */
  private openWater(x: number, z: number, radius: number): boolean {
    if (!this.river.clear(x, z, radius) || this.stones.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + radius)) return false;
    for (const dx of [-radius, 0, radius]) for (const dz of [-radius, 0, radius]) {
      if (wayHeight(x + dx, z + dz) >= RIVER.water) return false;
    }
    return true;
  }

  /** Faced the way it swims through the water, its tail as hard at it as it goes, its leap and its rise; its numbers set. */
  private lays(f: Fish, n: number, dt: number, t: number, s: number, off: number, x: number, z: number, way: { x: number; y: number }, seed: number): void {
    const was = f.was ?? { s, off }, still = dt > 0;
    // (through the water: what it makes good over the ground and the current it holds against besides)
    const vs = still ? (s - was.s) / dt - CURRENT : -CURRENT, vo = still ? (off - was.off) / dt : 0, swims = Math.hypot(vs, vo);
    f.was = { s, off };
    const wx = way.x * vs - way.y * vo, wz = way.y * vs + way.x * vo, wants = Math.atan2(wx, wz);
    let turn = Math.atan2(Math.sin(wants - f.facing), Math.cos(wants - f.facing));
    // (whipped round as it bolts, in its own time else)
    const quick = f.calm < 1 ? 14 : 3.2, most = (f.calm < 1 ? 15 : 4) * dt;
    turn = Math.max(-most, Math.min(most, turn * (1 - Math.exp(-dt * quick))));
    f.facing += turn;
    f.bend += ((dt > 0 ? Math.max(-1, Math.min(1, turn / dt * 0.16)) : 0) - f.bend) * (1 - Math.exp(-dt * 9));
    // (a slow sweep at rest, 1.3 a second for a trout; a small fish quicker than a great one, and none past what an eye follows)
    const effort = Math.min(1, Math.max(0, (swims - 0.25) / 2.2)), rate = Math.min(6.5, (1.1 + 4.2 * effort) * Math.min(1.7, 0.72 + 0.12 / f.long));
    f.beat += (rate - f.beat) * (1 - Math.exp(-dt * 6));
    f.phase = (f.phase + f.beat * 6.28319 * dt) % 6283.19;
    let y = RIVER.water - f.deep - 0.035 * Math.min(1, Math.max(0, 1 - f.calm)), pitch = 0.05 * Math.sin(t * 0.6 + seed), much = 0.42 + 0.75 * effort;
    const into = f.leaps ? ((t / f.leaps + f.turn) % 1) * f.leaps / LEAP.lasts : 1;
    const room = f.long * 0.55 + 0.12;
    // Test the whole arc at takeoff, then the current body if a wader turns it.
    const ahead = (d: number): boolean => this.openWater(x + Math.sin(f.facing) * d, z + Math.cos(f.facing) * d, room);
    if (f.leaps && (f.rose === 1 ? ahead(Math.min(1, into) * LEAP.along)
      : into < 0.15 && f.calm > 3 && ahead(0) && ahead(LEAP.along / 2) && ahead(LEAP.along))) {
      // (out of it in an arc, nose up and then down, and in again further on)
      const u = Math.min(1, into);
      if (f.rose !== 1) { f.rose = 1; this.breaks(x, z, 0.75); }
      f.on = u * LEAP.along;
      y += (4 * u * (1 - u)) * (LEAP.high + f.deep) + 0.02;
      pitch = 1.1 * (1 - 2 * u);
      much = 1.2;
      if (into >= 1 || into < 0) { f.rose = 0; this.breaks(x + Math.sin(f.facing) * f.on, z + Math.cos(f.facing) * f.on, 1); }
    } else if (f.rose === 1) {
      f.rose = 0;
      f.on = 0;
    } else if (f.kind !== 'pike' && f.kind !== 'minnow') {
      // (now and then one comes up for a fly: a kiss at the top of the water and a ring)
      const every = 26 + (n * 7) % 23, since = ((t / every + f.turn) % 1) * every, up = since < 1.5 && f.calm > 3 && ahead(f.on) ? Math.sin(Math.PI * since / 1.5) ** 2 : 0;
      y += (f.deep - 0.045) * up;
      pitch += 0.38 * up * (since < 0.75 ? 1 : -0.6);
      if (up > 0.96 && !f.rose) { f.rose = 2; ripple(x + Math.sin(f.facing) * f.long * 0.45, z + Math.cos(f.facing) * f.long * 0.45, 0.42); }
      if (up < 0.1 && f.rose === 2) f.rose = 0;
    }
    if (f.rose !== 1) f.on *= Math.exp(-dt / 1.6);
    x += Math.sin(f.facing) * f.on;
    z += Math.cos(f.facing) * f.on;
    this.rows.set([x, y, z, f.facing, pitch, f.phase, much, f.bend, f.long, (seed * 0.61803) % 1, 0, 0, 0, 0, 0, 0], n * 16);
  }

  /** The water broken by one leaving it or falling back. */
  private breaks(x: number, z: number, strong: number): void {
    ripple(x, z, strong);
    splash(x, z, strong * 0.5);
    wade.plop(Math.hypot(x - G.player.pos.x, z - G.player.pos.z));
  }
}

/** How far down the river its two gates are (m). */
export const gatesDown = (): readonly [number, number] => {
  const [a, b] = WATER_GATES.map(({ x, z }) => nearestOfRiver(x, z).k * STEP);
  return [a, b];
};

/** The river's fish put in it; returns what they do each frame. */
export function stock(scene: Node, river: River, stones: readonly Breaks[]): (dt: number) => void {
  const school = new School(river, stones);
  scene.add(school.mesh);
  return (dt) => school.update(dt);
}
