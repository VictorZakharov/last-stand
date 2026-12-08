// The tunnel behind the chamber's front rock (world/trials/shape.ts' `TUNNEL`; world/houses/trials.ts puts it in the
// room): where the sunken stair in the ruins brings him down, its far end the old stair itself, its dressed steps
// going up between low walls as the stair outside does and lost in a glowing mist (from the manager's round 15: "tunnel
// end as a stone staircase fading into glowing mist", no rockfall, no hole); from there a low passage of raw rock runs
// east, bends round to the south, and
// goes down by steps cut in the rock to its mouth in the front of the cavern, the chamber opening out beyond (Kenneth's
// round 5: "Should spawn you in the tunnel, that kinda twists out, so you don't see everything at the moment you
// teleport", "Should also show the direction you came from (the rock crevice), but you should be unable to go that
// way", "We need some better stairs"). Its walls and roof are swept along its way, a rough arch pushed out by the rock's
// noise and ledges, never in past where a body is kept (its bounds are boxes of the wall's, `tunnelBounds`, a little
// inside the rock as drawn); its steps are blocks of dressed stone, each tread worn hollow in its middle and rounded at
// its nose where feet came down, chipped, the riser under it, their ends running into the walls; a lantern hangs at
// the bend from an iron bracket (the room's light), so the way out reads as the way to go.
import {
  AdditiveBlending, Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { nearGlow } from '../../core/materials';
import { mulberry, TAU } from '../../util';
import { boxUVs } from '../props';
import { creased, rockPiece, type RockKind } from './boulders';
import { dressedBlock } from './dressed';
import { ease, MOUTH, TUNNEL, TUNNEL_BOUNDS, tunnelFloor } from './shape';
import { bracket, lantern } from './lantern';

/** the bend's middle and radius (m): the north leg's middle line turns west round it into the west leg's */
const BEND = { x: -2, z: TUNNEL.stairs[1], r: 2 };
/** the stair up at the west leg's end: where its first riser stands (x), how many steps, each one's rise and tread,
 *  its half width between its walls, its walls' height over each tread and thickness (m) */
const UP = { from: TUNNEL.end - 0.05, steps: 11, rise: 0.19, tread: 0.4, half: 1.2, cheek: 0.5, thick: 0.4 } as const;
/** how far the stair runs and how high it climbs (m) */
const UP_RUN = UP.steps * UP.tread, UP_RISE = UP.steps * UP.rise;
/** the west leg's middle (z), where it begins to narrow toward its end (x) and where it ends, past the stair's head
 *  in the mist (x) */
const WEST_Z = BEND.z + BEND.r, CRACK_FROM = TUNNEL.end - 0.5, CRACK_TO = UP.from - UP_RUN - 1.2;
/** the passage as drawn: its walls' half width and its roof's height over its floor (m), out past the bounds */
const ARCH = { half: 1.6, high: TUNNEL.high, flare: [MOUTH.half + 0.35, MOUTH.high + 0.5] as const };
/** the passage at its end over the stair's head: its half width and roof's height there (m) */
const CRACK = { half: 1.45, high: 3.1 };
/** the mist the stair goes up into: how many veils hang across it, the first's x and how far apart (m), the first's
 *  strength and the last's (a share of white), how far up from the steps it lies thickest (m) and its colour */
const MIST = { veils: 7, first: UP.from - 2.1, apart: 0.46, near: 0.16, far: 0.95, low: 1.3, color: 0xd6ecff } as const;
/** samples along the way (m apart) and round the arch (round 15: at 0.22 and 18, its facets read as big flat planes
 *  in the lantern's light, Kenneth's 330 "walls in tunnel need work") */
const ALONG = 0.15, ROUND = 30;
/** the rock over the passage: how far out from its walls it reaches (m) */
const CAP = { wide: 9, steps: 6 } as const;
/** the dark past it, shown while he's in the tunnel: how far out it reaches (m), how far under the cap it lies (m), and
 *  the nearest it comes to the chamber (z: never out over the island) */
const SHROUD = { wide: 48, steps: 2, under: 0.03, from: TUNNEL.mouth - 0.2 } as const;
/** where the walls' faces meeting at a point are creased rather than smoothed (rad) */
const WALL_CREASE = 0.5;
/** the passage's strata: beds a metre (up), how far each bed's lip stands out (m) */
const STRATA = { beds: 1.7, lip: 0.07 } as const;
/** the dark round the tunnel seen from over it: the chamber's background (sRGB) */
const SHROUD_DARK = 0x050a10;
/** the dressed stone's grey and the raw rock's (linear) */
const STEP_GREY = 0.22, ROCK = 0.27;

/** A point of the tunnel's way: where it is, which way it runs (one long, in x and z), how far along (m). */
interface WayPoint { x: number; z: number; tx: number; tz: number; s: number }

/** The tunnel's way from its mouth to the crack's end, a point every `ALONG` m. */
function wayPoints(): WayPoint[] {
  const out: WayPoint[] = [];
  let s = 0;
  const line = (x0: number, z0: number, x1: number, z1: number): void => {
    const long = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(long / ALONG));
    for (let k = out.length ? 1 : 0; k <= n; k++) {
      const t = k / n;
      out.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, tx: (x1 - x0) / long, tz: (z1 - z0) / long, s: s + long * t });
    }
    s += long;
  };
  line(0, TUNNEL.mouth - 0.4, 0, BEND.z);
  const arcN = Math.round((Math.PI / 2 * BEND.r) / ALONG);
  for (let k = 1; k <= arcN; k++) {
    const a = (k / arcN) * Math.PI / 2;
    out.push({ x: BEND.x + Math.cos(a) * BEND.r, z: BEND.z + Math.sin(a) * BEND.r, tx: -Math.sin(a), tz: Math.cos(a),
      s: s + a * BEND.r });
  }
  s += Math.PI / 2 * BEND.r;
  line(BEND.x, WEST_Z, CRACK_TO, WEST_Z);
  return out;
}

/** The floor's height under the arch at (x, z) for its walls' foot: the lower of the steps near it. */
function footAt(x: number, z: number): number {
  return Math.min(tunnelFloor(x, z - 0.5), tunnelFloor(x, z)) - 0.35;
}

/** The roof's base at (x, z): the floor's height eased over the steps, so the roof rises with them unbroken, and up
 *  again over the stair at the west leg's end. */
function roofBase(z: number, x = 0): number {
  return TUNNEL.rise * ease(TUNNEL.stairs[0] - 0.4, TUNNEL.stairs[1] + 0.2, z)
    + UP_RISE * ease(UP.from + 0.3, UP.from - UP_RUN, x);
}

/** The arch's half width and height at a way point: flared into the mouth's hole, drawn in a little to its end. */
function archAt(w: WayPoint): [number, number] {
  const mouth = 1 - ease(TUNNEL.mouth, TUNNEL.mouth + 1.8, w.z);
  const crack = w.x < CRACK_FROM ? ease(CRACK_FROM, CRACK_TO, w.x) : 0;
  const half = ARCH.half + (ARCH.flare[0] - ARCH.half) * mouth;
  const high = ARCH.high + (ARCH.flare[1] - ARCH.high) * mouth;
  return [half + (CRACK.half - half) * crack, high + (CRACK.high - high) * crack];
}

/** The tunnel's raw rock's colour at `p` pushed out by `pushed` (into `out` at `i`): cold grey in thin strata, darker
 *  where it's pushed back, damp streaks down it. */
function rockShade(p: Vec3, pushed: number, out: number[]): void {
  const strata = 0.82 + 0.18 * Math.sin(p.y * 2.6 + valueNoise3(p.x * 0.4, p.y * 0.3, p.z * 0.4, 441) * 9);
  const wet = ease(0.62, 0.78, valueNoise3(p.x * 1.2, p.y * 0.12, p.z * 1.2, 442));
  const k = ROCK * strata * Math.max(0.45, 1.1 - pushed * 0.8) * (1 - 0.35 * wet);
  out.push(k * 0.86, k * (0.92 + 0.03 * wet), k * (1 + 0.08 * wet));
}

/** The walls and roof: an arch swept along the way, pushed out by the rock's noise, split into its foot (`low`, kept
 *  from every view) and the rest (`high`, cut away as the eye looks down from over it). */
function arches(way: WayPoint[]): { low: Geometry; high: Geometry; cap: Geometry; shroud: Geometry } {
  const ring = ROUND + 3;
  const pos: number[][] = way.map(() => []), colour: number[][] = way.map(() => []), uv: number[][] = way.map(() => []);
  const p = new Vec3();
  for (const [i, w] of way.entries()) {
    const [half, high] = archAt(w), foot = footAt(w.x, w.z), base = roofBase(w.z, w.x);
    // (across: to the way's right as it runs from the mouth, so the arch rises up its right wall and down its left)
    const ax = -w.tz, az = w.tx;
    for (let j = 0; j < ring; j++) {
      let side: number, up: number;
      if (j === 0) [side, up] = [1, foot];
      else if (j === ring - 1) [side, up] = [-1, foot];
      else {
        const t = (j - 1) / (ring - 3), a = t * Math.PI, c = Math.cos(a), s = Math.sin(a);
        side = Math.sign(c) * Math.abs(c) ** 0.42;
        up = base + high * s ** 0.62;
      }
      p.set(w.x + ax * side * half, up, w.z + az * side * half);
      // (pushed out from the arch's middle, never in: ledges, lumps and chips of the raw rock)
      const lump = valueNoise3(p.x * 0.55, p.y * 0.5, p.z * 0.55, 431);
      // (ledges eased from one to the next over half a band: rounded, each was a jump of 7 cm between two rows of
      // points, a thin face standing on the wall that read as a dark slit, Kenneth's round 16, "loose geometry on the
      // tunnel walls")
      const q = valueNoise3(p.x * 0.3, p.y * 0.9, p.z * 0.3, 432) * 3, ledge = (Math.floor(q) + ease(0.5, 1, q % 1)) / 3;
      const chip = valueNoise3(p.x * 2.4, p.y * 2.4, p.z * 2.4, 433);
      // (in beds: each bed's lip standing out over the seam under it, the beds wavering along the rock)
      const bed = p.y * STRATA.beds + 1.4 * valueNoise3(p.x * 0.3, 0.5, p.z * 0.3, 434), inBed = bed - Math.floor(bed);
      // (each bed swelling out and back in, never a lip dropping at once to the seam: the same slits)
      const lip = STRATA.lip * (0.5 - 0.5 * Math.cos(inBed * TAU)), seam = 1 - ease(0.0, 0.12, inBed);
      const pushed = j === 0 || j === ring - 1 ? 0.15 : 0.08 + 0.32 * lump + 0.22 * ledge + 0.1 * chip + lip;
      // (out across by `side` along (ax, az), one long, and up by `oy`: read across by x alone, the west leg's
      // across is (0, az), and at the arch's foot `oy` near 0 the push was over a length of 1e-30, its points thrown
      // 10^15 m off, drawn as slabs across the chamber)
      const oy = j === 0 || j === ring - 1 ? 0 : Math.max(0, (up - base) / high) ** 2;
      const len = Math.hypot(side, oy) || 1;
      p.set(p.x + (ax * side / len) * pushed, p.y + (oy / len) * pushed, p.z + (az * side / len) * pushed);
      pos[i].push(p.x, p.y, p.z);
      rockShade(p, pushed + 0.35 * seam, colour[i]);
      uv[i].push(w.s / 4, (side + 1) * half / 4 + p.y / 4);
    }
  }
  // (a grid of the rings' points from `from` to `to` round them, indexed, then creased: smooth across the rock's
  // lumps, sharp at a ledge's lip. Flat-shaded, round 15's finer walls read as a checker of light and dark triangles.)
  const sheet = (from: number, to: number): Geometry => {
    const P: number[] = [], C: number[] = [], U: number[] = [], index: number[] = [], wide = to - from + 1;
    for (let i = 0; i < way.length; i++) {
      for (let j = from; j <= to; j++) {
        P.push(pos[i][j * 3], pos[i][j * 3 + 1], pos[i][j * 3 + 2]);
        C.push(colour[i][j * 3], colour[i][j * 3 + 1], colour[i][j * 3 + 2]);
        U.push(uv[i][j * 2], uv[i][j * 2 + 1]);
      }
    }
    const at = (i: number, j: number): number => i * wide + (j - from);
    for (let i = 0; i + 1 < way.length; i++) {
      for (let j = from; j < to; j++) {
        // (wound to face in, toward the way's middle)
        index.push(at(i, j), at(i, j + 1), at(i + 1, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1));
      }
    }
    const g = new Geometry();
    g.setAttribute('position', floats(new Float32Array(P), 3));
    g.setAttribute('color', floats(new Float32Array(C), 3));
    g.setAttribute('uv', floats(new Float32Array(U), 2));
    g.setIndex(index);
    return creased(g, WALL_CREASE);
  };
  const split = 4;
  const low = mergeGeometries([sheet(0, split), sheet(ring - 1 - split, ring - 1)]);
  const edges: [number, number] = [split, ring - 1 - split];
  return {
    low, high: sheet(split, ring - 1 - split), cap: cap(way, pos, edges),
    shroud: cap(way, pos, edges, { wide: SHROUD.wide, steps: SHROUD.steps, lift: -SHROUD.under, from: SHROUD.from }),
  };
}

/** The rock over the walls' foot, out either side from its top edge (the ring's points at `edges`), and past the
 *  passage's end: dark, level but for the rock's lumps, each stretch a hair over the one before it so where the bend's
 *  stretches lie over each other they never fight. Drawn always: inside, the roof hides it; from over the passage, its
 *  roof cut away, the passage is a cut in solid rock (Kenneth's round 15, 331: zoomed out in the tunnel, its walls
 *  stood as thin shells over the dark, the chamber's floor beyond them). */
function cap(way: WayPoint[], pos: number[][], edges: [number, number],
  reach: { wide: number; steps: number; lift: number; from: number } = { ...CAP, lift: 0, from: -Infinity }): Geometry {
  const P: number[] = [], C: number[] = [], U: number[] = [];
  const put = (x: number, y: number, z: number): void => {
    // (never out over the chamber: the shroud stops at the front's rock)
    z = Math.max(z, reach.from);
    P.push(x, y, z);
    const k = ROCK * 0.22 * (0.6 + 0.8 * valueNoise3(x * 0.6, 0.5, z * 0.6, 471));
    C.push(k * 0.9, k * 0.93, k);
    U.push(x / 4, z / 4);
  };
  // (a quad, wound to face up)
  const quad = (a: number[], b: number[], c: number[], d: number[]): void => {
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    for (const q of up > 0 ? [a, b, c, c, b, d] : [a, c, b, b, c, d]) put(q[0], q[1], q[2]);
  };
  const out = (i: number, j: number, side: number, long: number, lift: number): number[] => {
    const w = way[i], x = pos[i][j * 3], y = pos[i][j * 3 + 1] + lift, z = pos[i][j * 3 + 2];
    const lump = long ? Math.min(1, long) * 0.9 * (valueNoise3(x * 0.45, 0.2, z * 0.45, 472) - 0.3) : 0;
    return [x - w.tz * side * long, y + lump + reach.lift, z + w.tx * side * long];
  };
  for (let i = 0; i + 1 < way.length; i++) {
    for (const [n, j] of edges.entries()) {
      // (each stretch a hair over the one before it: where the bend's stretches sweep over each other, round its
      // inner side, they never fight; short there, the bend's other side was left open over the dark, round 16)
      const side = n === 0 ? 1 : -1, lift = 0.004 * i, long = reach.wide;
      // (out in steps, each a little lumpier: one quad its whole width read as a lit flat floor from over it)
      for (let n = 0; n < reach.steps; n++) {
        const d0 = (long * n) / reach.steps, d1 = (long * (n + 1)) / reach.steps;
        quad(out(i, j, side, d0, lift), out(i + 1, j, side, d0, lift), out(i, j, side, d1, lift),
          out(i + 1, j, side, d1, lift));
      }
    }
  }
  // (past the passage's end, over the heap's back and on into the rock)
  const last = way.length - 1, y = pos[last][edges[0] * 3 + 1] + 0.004 * last + reach.lift, x0 = way[last].x;
  quad([x0, y, WEST_Z - reach.wide], [x0, y, WEST_Z + reach.wide], [x0 - reach.wide, y, WEST_Z - reach.wide],
    [x0 - reach.wide, y, WEST_Z + reach.wide]);
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(P), 3));
  g.setAttribute('color', floats(new Float32Array(C), 3));
  g.setAttribute('uv', floats(new Float32Array(U), 2));
  g.computeVertexNormals();
  return g;
}

/** Scree along the walls' foot where the rock has shed it, in the stone the steps are: none over the steps, and none
 *  where a body walks (the tunnel keeps one to `TUNNEL.half` of its middle line). */
function wallFoot(way: WayPoint[], rng: () => number): Geometry {
  const parts: Geometry[] = [];
  let seed = 1950;
  for (const [i, w] of way.entries()) {
    if (i % 2 || (w.x === 0 && w.z > TUNNEL.stairs[0] - 0.2 && w.z < TUNNEL.stairs[1] + 0.2) || w.x < UP.from + 0.3) {
      continue;
    }
    const [half] = archAt(w);
    for (const side of [-1, 1]) {
      if (rng() < 0.35) continue;
      const off = Math.min(half, TUNNEL.half + 0.08 + rng() * 0.22), size = 0.06 + rng() ** 2 * 0.3;
      const x = w.x - w.tz * side * off, z = w.z + w.tx * side * off;
      parts.push(rockPiece(seed++, size, rng() * TAU, rng() < 0.5 ? 'block' : 'wedge', 0.6, size > 0.2 ? 2 : 1, 0.4)
        .translate(x, tunnelFloor(x, z), z));
    }
  }
  return mergeGeometries(parts);
}

/** The crack's end, closed: the last arch's ring drawn in to a ragged seam of rock. */
function crackEnd(way: WayPoint[]): Geometry {
  const w = way[way.length - 1], [half, high] = archAt(w), foot = footAt(w.x, w.z);
  const tall = roofBase(w.z, w.x) + high + 1 - foot;
  const g = shapes.plane(half * 2 + 0.6, tall, 10, 14).rotateY(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // (bulging back into the rock in the middle, ragged: flat, it read as a door beyond the heap)
    const y = p.getY(i) + foot + tall / 2, z = p.getZ(i), middle = 1 - (z / (half + 0.3)) ** 2;
    const back = 0.9 * middle + 0.5 * valueNoise3(y * 1.2, z * 2.2, 0.4, 445) + 0.15 * valueNoise3(y * 4, z * 4, 0.9, 446);
    p.setXYZ(i, w.x - 0.1 - back, y, WEST_Z + z);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  const colour = new Float32Array(flat.attributes.position.count * 3).fill(ROCK * 0.45);
  flat.setAttribute('color', floats(colour, 3));
  return flat;
}

/** The floor of raw rock where no step is: at the mouth before the steps, and from the bend on, worn smooth along its
 *  middle, a little uneven under the walls. */
function rockFloor(way: WayPoint[]): Geometry {
  const pos: number[] = [], colour: number[] = [], uv: number[] = [];
  const across = 8;
  const put = (x: number, z: number): void => {
    const edge = Math.abs(x) > ARCH.half - 0.3 ? 0.03 : 0;
    const y = tunnelFloor(x, z) - 0.015 - 0.03 * valueNoise3(x * 2, 0.3, z * 2, 451) - edge;
    pos.push(x, y, z);
    const worn = 1 - Math.min(1, Math.abs(x) / ARCH.half);
    const k = ROCK * (0.85 + 0.25 * worn) * (0.85 + 0.3 * valueNoise3(x * 1.5, 0.7, z * 1.5, 452));
    colour.push(k * 0.9, k * 0.93, k);
    uv.push(x / 4, z / 4);
  };
  for (let i = 0; i + 1 < way.length; i++) {
    const a = way[i], b = way[i + 1];
    // (none over the steps: they're blocks of their own)
    if (a.z > TUNNEL.stairs[0] - 0.05 && b.z < TUNNEL.stairs[1] + 0.001 && a.x === 0 && b.x === 0) continue;
    const [ha] = archAt(a), [hb] = archAt(b);
    for (let j = 0; j < across; j++) {
      const t0 = j / across * 2 - 1, t1 = (j + 1) / across * 2 - 1;
      const pa = (t: number): [number, number] => [a.x - a.tz * t * (ha + 0.2), a.z + a.tx * t * (ha + 0.2)];
      const pb = (t: number): [number, number] => [b.x - b.tz * t * (hb + 0.2), b.z + b.tx * t * (hb + 0.2)];
      const quad = [pa(t0), pa(t1), pb(t0), pb(t0), pa(t1), pb(t1)];
      for (const [x, z] of quad) put(x, z);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.computeVertexNormals();
  return g;
}

/** The steps down to the chamber: each laid of two or three blocks of the builders' dressed stone across, the joints
 *  wandering step to step, each block solid down into the rock and worn at its nose where feet came down (Kenneth's
 *  round 16, "need better stairs": they were one smooth sheet with grooves); grit gathered in the corners. */
function steps(rng: () => number): Geometry {
  const [from, to] = TUNNEL.stairs, n = TUNNEL.steps, tread = (to - from) / n, rise = TUNNEL.rise / n;
  const wide = ARCH.half + 0.35, parts: Geometry[] = [];
  let seed = 1601;
  for (let k = 0; k < n; k++) {
    const z0 = from + tread * k, top = rise * (k + 1) - 0.004, h = top + 0.4;
    // (two or three across, never a joint where the last step had one)
    const cuts = rng() < 0.5 ? [-0.3 - rng() * 0.4, 0.3 + rng() * 0.4] : [(rng() - 0.5) * 0.8];
    const edges = [-wide, ...cuts, wide];
    for (let e = 0; e + 1 < edges.length; e++) {
      const x0 = edges[e], x1 = edges[e + 1], tint = 0.82 + rng() * 0.2;
      parts.push(dressedBlock(seed++, x1 - x0 - 0.02, h, tread + 0.06, 0.95, tint * STEP_GREY / 0.26)
        .rotateX((rng() - 0.5) * 0.008).translate((x0 + x1) / 2, top - h / 2, z0 + tread / 2 + 0.03));
    }
  }
  // (grit and chips gathered in the steps' back corners and at the walls)
  const grit: Geometry[] = [];
  for (let k = 0; k < n; k++) {
    const z = from + tread * (k + 1) - 0.04, y = rise * (k + 1);
    for (let m = 0; m < 9; m++) {
      const x = (rng() < 0.5 ? -1 : 1) * (ARCH.half - 0.05 - rng() * 0.7), size = 0.025 + rng() * 0.05;
      const chip = shapes.icosahedron(size, 0).toNonIndexed();
      chip.scale(1, 0.6, 1).translate(x, y + size * 0.3, z - rng() * 0.12);
      grit.push(chip);
    }
  }
  const gritGeo = mergeGeometries(grit);
  gritGeo.setAttribute('uv', floats(new Float32Array(gritGeo.attributes.position.count * 2), 2));
  boxUVs(gritGeo);
  gritGeo.setAttribute('color', floats(new Float32Array(gritGeo.attributes.position.count * 3).fill(0.12), 3));
  gritGeo.computeVertexNormals();
  return mergeGeometries([...parts, gritGeo]);
}

/** The crack's half width at x along the west leg (m): the passage's, drawn in to the crack's as it closes. */
function crackHalf(x: number): number {
  const crack = x < CRACK_FROM ? ease(CRACK_FROM, CRACK_TO, x) : 0;
  return ARCH.half + (CRACK.half - ARCH.half) * crack;
}

/** the walls either side of the stair up: a course's height and a block's length (m), the coping's thickness and how
 *  far it overhangs the wall's faces (m) */
const UP_WALL = { course: 0.38, block: 0.8, coping: 0.17, over: 0.05 } as const;

/**
 * The old stair up at the west leg's end, the way he came down (round 15: the rockfall and the shaft over it read as
 * a cave-in, not as the way from the ruins): blocks of the builders' dressed stone, two across each step at a joint
 * set off from the last, solid down into the floor; either side a wall of blocks laid in courses, joint over joint,
 * its top cut along the stair's slope under one coping running up it (Kenneth's round 16: a block and a coping stone a
 * step read as stacked plates); each face lit colder and paler the higher up it stands, the mist's glow on it. A body
 * is kept off it at its foot by the tunnel's bounds (`TUNNEL.end`).
 */
function upStair(rng: () => number): Geometry {
  const parts: Geometry[] = [];
  const floor = TUNNEL.rise;
  let seed = 1801;
  for (let k = 0; k < UP.steps; k++) {
    const x = UP.from - UP.tread * (k + 0.5), top = floor + UP.rise * (k + 1), deep = 0.35, h = top - floor + deep;
    // (two blocks across, the joint wandering step to step)
    const joint = (rng() - 0.5) * UP.half * 0.9;
    for (const [z0, z1] of [[-UP.half, joint], [joint, UP.half]]) {
      const tint = 0.9 + rng() * 0.18;
      parts.push(dressedBlock(seed++, UP.tread + 0.03, h, z1 - z0 - 0.02, 0.8, tint)
        .translate(x, top - h / 2, WEST_Z + (z0 + z1) / 2));
    }
  }
  // (the walls' top along the slope: over the stair's noses by the wall's height)
  const line = (x: number): number => floor + UP.cheek + UP.rise * (1 + (UP.from - x) / UP.tread);
  const head = UP.from - UP_RUN, foot = UP.from + 0.02, slope = UP.rise / UP.tread;
  for (const side of [-1, 1]) {
    const z = WEST_Z + side * (UP.half + UP.thick / 2);
    for (let c = 0, y0 = floor - 0.3; y0 < line(head); c++, y0 += UP_WALL.course) {
      const y1 = y0 + UP_WALL.course;
      // (where this course runs: from the stair's head down to where the slope comes down to its foot)
      const low = Math.min(foot, UP.from - ((y0 + 0.08 - floor - UP.cheek) / UP.rise - 1) * UP.tread);
      for (let xb = low + (c % 2 ? UP_WALL.block / 2 : 0); xb > head + 0.05; xb -= UP_WALL.block) {
        const hi = Math.min(xb, low), lo = Math.max(head, xb - UP_WALL.block * (0.85 + rng() * 0.3));
        if (hi - lo < 0.15) continue;
        const mx = (hi + lo) / 2, my = (y0 + y1) / 2, w = hi - lo - 0.02, tall = UP_WALL.course - 0.02;
        // (laid in place, its top cut down to the slope where the slope comes under it)
        parts.push(dressedBlock(seed++, w, tall, UP.thick, 0.6, 0.85 + rng() * 0.12, (v) => {
          const wx = mx + v.x;
          v.set(wx, Math.min(my + v.y, line(wx) - 0.01), z + v.z);
        }));
      }
    }
    // (the coping, in long stones laid up the slope, each a hair over the wall's cut top)
    const pieces = 3, along = (foot - head) / pieces, tilt = Math.atan(slope);
    for (let p = 0; p < pieces; p++) {
      const x1 = foot - p * along, x0 = x1 - along, mx = (x0 + x1) / 2, long = along / Math.cos(tilt) - 0.02;
      parts.push(dressedBlock(seed++, long, UP_WALL.coping, UP.thick + UP_WALL.over * 2, 0.5, 1.05)
        .rotateZ(-tilt).translate(mx, line(mx) + UP_WALL.coping / 2 / Math.cos(tilt) - 0.02, z));
    }
  }
  return misted(mergeGeometries(parts));
}

/** The stair's faces lit by the mist it goes up into: paler and colder the higher up it they stand, as a glow in
 *  their colours (the room's lights are its 10, and the mist's is none of them). */
function misted(g: Geometry): Geometry {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const lit = ease(UP.from - 0.6, UP.from - UP_RUN + 0.4, p.getX(i));
    c.setXYZ(i, c.getX(i) * (1 + 1.3 * lit), c.getY(i) * (1 + 1.6 * lit), c.getZ(i) * (1 + 2.1 * lit));
  }
  return g;
}

/** The mist the stair goes up into: veils across the passage, each thicker than the one before it up the stair, the
 *  last a wall of glow, each thickest low over the steps and fading toward the walls and the roof (in its vertices'
 *  colours, added to what's behind). */
function mist(): Geometry {
  const parts: Geometry[] = [];
  const across = 14, up = 12;
  for (let k = 0; k < MIST.veils; k++) {
    const x = MIST.first - k * MIST.apart, t = k / (MIST.veils - 1);
    const strength = MIST.near + (MIST.far - MIST.near) * t ** 1.6;
    const stepTop = TUNNEL.rise + UP_RISE * ease(UP.from, UP.from - UP_RUN, x);
    const roof = roofBase(WEST_Z, x) + CRACK.high + 0.2, half = ARCH.half + 0.2;
    const g = shapes.plane(half * 2, roof - stepTop + 0.4, across, up).rotateY(Math.PI / 2);
    const pos = g.attributes.position, colour = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i), y = pos.getY(i) + (roof + stepTop - 0.4) / 2;
      pos.setXYZ(i, x, y, WEST_Z + z);
      const side = Math.max(0, 1 - (z / half) ** 2) ** (0.7 - 0.5 * t);
      const height = Math.exp(-Math.max(0, y - stepTop) / (MIST.low + 2.5 * t)) * ease(stepTop - 0.4, stepTop + 0.1, y);
      const k2 = strength * side * (0.25 * t + height);
      colour.set([k2, k2, k2], i * 3);
    }
    g.setAttribute('color', floats(colour, 3));
    parts.push(g);
  }
  return mergeGeometries(parts);
}

/** Whether (x, z) is in the tunnel, past its mouth (the room holds the zoom close there). */
export const inTunnel = (x: number, z: number): boolean => z > TUNNEL.mouth + 0.3 && x > CRACK_TO - 1 && x < TUNNEL.half + 1;

/** how far inside the arch as drawn the eye is kept (m: off its walls and roof, off its floor) and the step it's walked
 *  back toward him by (m) */
const EYE_KEEP = { wall: 0.3, floor: 0.35, step: 0.05 } as const;
/** the way's points, made once for the eye's keep */
let eyeWay: WayPoint[] | null = null;

/** Whether `p` is inside the tunnel's arch (`EYE_KEEP` in from it): the arch at the way's point nearest, before the
 *  rock's push (which only pushes out), from its mouth's flare to its end in the mist. */
function eyeInside(p: Vec3): boolean {
  const way = (eyeWay ??= wayPoints());
  let best = 0, bestD = Infinity;
  for (let i = 0; i < way.length; i++) {
    const d = (p.x - way[i].x) ** 2 + (p.z - way[i].z) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const w = way[best], dx = p.x - w.x, dz = p.z - w.z;
  const along = dx * w.tx + dz * w.tz, across = Math.abs(-dx * w.tz + dz * w.tx);
  if ((best === 0 && along < 0) || (best === way.length - 1 && along > 0)) return false;
  // (the passage's own arch, never the mouth's flare: kept in the flare, the eye stood behind the portal's jambs)
  const [flared, flaredHigh] = archAt(w), half = Math.min(flared, ARCH.half), high = Math.min(flaredHigh, ARCH.high);
  const base = roofBase(w.z, w.x), side = across / (half - EYE_KEEP.wall);
  if (side >= 1) return false;
  const c = side ** (1 / 0.42), roof = base + high * Math.sqrt(1 - c * c) ** 0.62 - EYE_KEEP.wall;
  return p.y < roof && p.y > base + EYE_KEEP.floor;
}

/** the rises (a share of the way along) of the flatter lines tried from above, the view's own line first */
const FLATTER = [0.45, 0.25] as const;

const _eyeAt = new Vec3(), _eyeTo = new Vec3(), _flat = new Vec3();
/** How far out along the line from `from` to `to` (a share of it) the eye stays inside the tunnel. */
function keptAlong(from: Vec3, to: Vec3): number {
  const n = Math.ceil(to.distanceTo(from) / EYE_KEEP.step);
  let kept = 0;
  for (let k = 1; k <= n; k++) {
    if (!eyeInside(_eyeAt.lerpVectors(from, to, k / n))) break;
    kept = k / n;
  }
  return kept;
}

/**
 * The camera's eye brought back toward `from` (his chest) till it's inside the tunnel: walked out from him along the
 * line to it, it stops at the last point inside. Whatever the view, the zoom, the turn or the pitch, it never stands
 * outside the passage (from Kenneth: "the view in the tunnel, I can still see under it... just dont let the cam go out
 * of the tunnel... cant zoom out of it, only for tunnel"; the zoom held close and the dark round it, round 16, still
 * let him look in from beside it and under its floor). From above (`flatter`) the view's own line is steep and met
 * the roof right over his head, the eye looking straight down on him: lines at the same turn rising less are tried
 * too, as long, and the one reaching furthest from him is taken. Whether it moved it.
 */
export function keepEyeInTunnel(eye: Vec3, from: Vec3, flatter = false): boolean {
  if (eyeInside(eye) || !eyeInside(from)) return false;
  const long = eye.distanceTo(from);
  let best = keptAlong(from, eye) * long;
  _eyeTo.copy(eye);
  const across = Math.hypot(eye.x - from.x, eye.z - from.z);
  for (const rise of flatter && across > 0 ? FLATTER : []) {
    const out = long * Math.sqrt(1 - rise * rise) / across;
    const to = _flat.set(from.x + (eye.x - from.x) * out, from.y + long * rise, from.z + (eye.z - from.z) * out);
    const reach = keptAlong(from, to) * long;
    if (reach > best) {
      best = reach;
      _eyeTo.copy(to);
    }
  }
  eye.copy(from).addScaledVector(_eyeTo.sub(from).normalize(), best);
  return true;
}

/** What the tunnel gives the room. */
export interface Tunnel {
  /** its walls' foot, floor, steps and the stair up at its end, always drawn */
  group: Node;
  /** its walls' upper part and roof, cut away as the eye looks down from over it */
  roof: Node;
  /** its bounds, never shown: boxes of the wall's a body is kept out of, and the camera kept under its roof by */
  bounds: Node;
  /** where the lantern at the bend hangs, for its light */
  lanternAt: Vec3;
  /** how high its roof stands over the floor at the most (m): an eye over that is looking down on it */
  top: number;
  /** the dark round it, shown while he's in it */
  shroud: Mesh;
}

/** The tunnel, built into `room` (`M`: the cavern's rock, the dressed stone of the steps, the lantern's iron and its
 *  panes). */
export function buildTunnel(room: Node, M: { rock: LitMaterial; stone: LitMaterial; iron: LitMaterial; panes: UnlitMaterial }): Tunnel {
  const rng = mulberry(7741), way = wayPoints();
  const group = new Node();
  group.name = 'tunnel';
  room.add(group);
  const roofNode = new Node();
  roofNode.name = 'tunnel roof';
  room.add(roofNode);
  const { low, high, cap: over, shroud: dark } = arches(way);
  const end = crackEnd(way);
  const walls = new Mesh(mergeGeometries([low, end, over]), M.rock);
  walls.receiveShadow = true;
  walls.name = 'tunnel walls';
  group.add(walls);
  const roof = new Mesh(high, M.rock);
  roof.receiveShadow = true;
  roof.name = 'tunnel roof';
  roofNode.add(roof);
  // (the dark past the rock over it, as the cavern's own: zoomed out from over the tunnel he saw down past the cap's
  // edge into the chamber and its drop, Kenneth's round 16, "have just darkness around it when you are zoomed out,
  // cant see through nothin"; shown by the room while he's in the tunnel alone, so it never stands in the chamber)
  const shroud = new Mesh(dark, new UnlitMaterial({ color: new Color(SHROUD_DARK) }));
  shroud.name = 'tunnel shroud';
  shroud.visible = false;
  shroud.userData.noBake = true;
  shroud.userData.noMerge = true;
  group.add(shroud);
  const floor = new Mesh(rockFloor(way), M.rock);
  floor.receiveShadow = true;
  floor.name = 'tunnel floor';
  group.add(floor);
  const stairs = new Mesh(steps(rng), M.stone);
  // (the tunnel's stone casts no shadow: the two lights that cast, the shaft's and the stone's, never reach into it,
  // and cast, its steps and the rockfall that once ended it were half of the chamber's casters' triangles, round 7)
  stairs.receiveShadow = true;
  stairs.name = 'tunnel steps';
  group.add(stairs);
  const old = new Mesh(mergeGeometries([upStair(rng), wallFoot(way, rng)]), M.stone);
  old.receiveShadow = true;
  old.name = 'tunnel stair up';
  group.add(old);
  // (the mist the stair goes up into, cut away with the roof: from over the passage it stood as glowing slabs)
  const veils = new Mesh(mist(), nearGlow(new UnlitMaterial({
    color: new Color(MIST.color), vertexColors: true, transparent: true, opacity: 1, blending: AdditiveBlending,
    depthWrite: false, side: DoubleSide,
  })));
  veils.name = 'tunnel mist';
  veils.userData.noBake = true;
  roofNode.add(veils);
  // (the lantern at the bend, hung from a bracket in its outer wall, facing the bend's middle)
  const lamp = lantern();
  const out = Math.PI / 4, wallR = BEND.r + ARCH.half + 0.12;
  const wx = BEND.x + Math.cos(out) * wallR, wz = BEND.z + Math.sin(out) * wallR, hy = TUNNEL.rise + 2.55;
  const holder = new Node();
  holder.position.set(wx, hy, wz);
  holder.rotation.y = Math.atan2(BEND.x - wx, BEND.z - wz);
  group.add(holder);
  holder.add(new Mesh(bracket(0.42), M.iron));
  const hung = new Node();
  hung.position.set(0, -0.03, 0.41);
  holder.add(hung);
  hung.add(new Mesh(lamp.iron, M.iron), new Mesh(lamp.panes, M.panes));
  const lanternAt = new Vec3(wx + (BEND.x - wx) / wallR * 0.41, hy - 0.4, wz + (BEND.z - wz) / wallR * 0.41);
  return { group, roof: roofNode, bounds: tunnelBounds(), lanternAt, top: TUNNEL.rise + ARCH.high + 0.8, shroud };
}

/** The tunnel's bounds: its boxes of rock from the floor up past the roof, the box turned square to its bend, and its
 *  roof over it in steps rising with the floor (the camera's alone: no body reaches it). Never in the scene. */
function tunnelBounds(): Node {
  const node = new Node(), look = new LitMaterial({ color: 0x000000 });
  const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, turn = 0): void => {
    const m = new Mesh(shapes.box(x1 - x0, y1 - y0, z1 - z0), look);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    m.rotation.y = turn;
    node.add(m);
  };
  for (const [x0, z0, x1, z1] of TUNNEL_BOUNDS.boxes) box(x0, z0, x1, z1, -1, 9);
  const c = TUNNEL_BOUNDS.corner;
  box(c.x - c.half, c.z - c.half, c.x + c.half, c.z + c.half, -1, 9, Math.PI / 4);
  // (the bend's inner corner, round as its wall is drawn)
  const r = TUNNEL_BOUNDS.inner, post = new Mesh(shapes.cylinder(r.r, r.r, 10, 24), look);
  post.position.set(r.x, 4, r.z);
  node.add(post);
  // (its roof, a band at a time, under the roof as drawn)
  for (let z = TUNNEL.mouth - 0.2; z < TUNNEL.north[1] + 0.5; z += 0.5) {
    box(-9, z, 3, z + 0.5, roofBase(z) + TUNNEL.high - 0.25, 12);
  }
  return node;
}
