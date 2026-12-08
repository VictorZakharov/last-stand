// The tunnel behind the chamber's front rock (world/trials/shape.ts' `TUNNEL`; world/houses/trials.ts puts it in the
// room): where the crack in the ruins brings him down, its far end the crack itself, blocked by the rock that fell in
// it, a sliver of daylight high up it; from there a low passage of raw rock runs east, bends round to the south, and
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
/** the west leg's middle (z), where the crack begins (x, the rubble's foot) and where it ends, closing (x) */
const WEST_Z = BEND.z + BEND.r, CRACK_FROM = TUNNEL.end - 0.5, CRACK_TO = TUNNEL.end - 2.3;
/** the passage as drawn: its walls' half width and its roof's height over its floor (m), out past the bounds */
const ARCH = { half: 1.6, high: TUNNEL.high, flare: [MOUTH.half + 0.35, MOUTH.high + 0.5] as const };
/** the passage's dead end past the rockfall: its half width and roof's height at the last (m), the heap burying it */
const CRACK = { half: 0.9, high: 2.4 };
/** samples along the way (m apart) and round the arch (round 15: at 0.22 and 18, its facets read as big flat planes
 *  in the lantern's light, Kenneth's 330 "walls in tunnel need work") */
const ALONG = 0.15, ROUND = 30;
/** the shaft he came down, up through the roof over the rockfall (Kenneth's round 15, 329: "an actual hole that you
 *  came from"): its middle (x, z), its radius at its foot (m), where it leaves the roof and its head (y, m), how far
 *  it leans toward the stair above as it rises (m a metre), and its rows and sides */
const SHAFT = { x: TUNNEL.end - 1.05, z: BEND.z + BEND.r, r: 1.05, from: TUNNEL.rise + 2.7, top: TUNNEL.rise + 9.4,
  lean: 0.1, rows: 26, sides: 22 } as const;
/** the rock over the passage: how far out from its walls it reaches (m) */
const CAP = { wide: 9, steps: 6 } as const;
/** where the walls' faces meeting at a point are creased rather than smoothed (rad) */
const WALL_CREASE = 0.5;
/** the passage's strata: beds a metre (up), how far each bed's lip stands out (m) */
const STRATA = { beds: 1.7, lip: 0.07 } as const;
/** the jam: how many pieces, their sizes low and high in it (m), how far its foot runs out over the floor (m), how
 *  many great slabs lean across it, how high its heap stands at its middle (m: under the passage's roof, a gap left) */
const JAM = { pieces: 64, low: 1.1, high: 0.4, toe: 0.9, slabs: 3, heap: 2.3 };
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

/** The roof's base at (x, z): the floor's height eased over the steps, so the roof rises with them unbroken. */
function roofBase(z: number): number {
  return TUNNEL.rise * ease(TUNNEL.stairs[0] - 0.4, TUNNEL.stairs[1] + 0.2, z);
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
function arches(way: WayPoint[]): { low: Geometry; high: Geometry; cap: Geometry } {
  const ring = ROUND + 3;
  const pos: number[][] = way.map(() => []), colour: number[][] = way.map(() => []), uv: number[][] = way.map(() => []);
  const p = new Vec3();
  for (const [i, w] of way.entries()) {
    const [half, high] = archAt(w), foot = footAt(w.x, w.z), base = roofBase(w.z);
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
      const ledge = Math.round(valueNoise3(p.x * 0.3, p.y * 0.9, p.z * 0.3, 432) * 3) / 3;
      const chip = valueNoise3(p.x * 2.4, p.y * 2.4, p.z * 2.4, 433);
      // (in beds: each bed's lip standing out over the seam under it, the beds wavering along the rock)
      const bed = p.y * STRATA.beds + 1.4 * valueNoise3(p.x * 0.3, 0.5, p.z * 0.3, 434), inBed = bed - Math.floor(bed);
      const lip = STRATA.lip * ease(0.55, 0.92, inBed), seam = 1 - ease(0.0, 0.12, inBed);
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
  const sheet = (from: number, to: number, cut = false): Geometry => {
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
        const corners = cut ? [inShaft(pos[i], j), inShaft(pos[i + 1], j), inShaft(pos[i], j + 1),
          inShaft(pos[i + 1], j + 1)].filter(Boolean).length : 0;
        if (corners >= 2) continue;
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
  return { low, high: sheet(split, ring - 1 - split, true), cap: cap(way, pos, [split, ring - 1 - split]) };
}

/** The rock over the walls' foot, out either side from its top edge (the ring's points at `edges`), and past the
 *  passage's end: dark, level but for the rock's lumps, each stretch a hair over the one before it so where the bend's
 *  stretches lie over each other they never fight. Drawn always: inside, the roof hides it; from over the passage, its
 *  roof cut away, the passage is a cut in solid rock (Kenneth's round 15, 331: zoomed out in the tunnel, its walls
 *  stood as thin shells over the dark, the chamber's floor beyond them). */
function cap(way: WayPoint[], pos: number[][], edges: [number, number]): Geometry {
  const P: number[] = [], C: number[] = [], U: number[] = [];
  const put = (x: number, y: number, z: number): void => {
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
    return [x - w.tz * side * long, y + lump, z + w.tx * side * long];
  };
  for (let i = 0; i + 1 < way.length; i++) {
    for (const [n, j] of edges.entries()) {
      const side = n === 0 ? 1 : -1, lift = 0.004 * i;
      // (where the bend turns about this side, a short stretch: long ones would sweep over each other)
      const inner = way[i].x !== 0 && way[i].z < WEST_Z - 0.01 && side === -1;
      const long = inner ? 0.5 : CAP.wide;
      // (out in steps, each a little lumpier: one quad its whole width read as a lit flat floor from over it)
      for (let n = 0; n < CAP.steps; n++) {
        const d0 = (long * n) / CAP.steps, d1 = (long * (n + 1)) / CAP.steps;
        quad(out(i, j, side, d0, lift), out(i + 1, j, side, d0, lift), out(i, j, side, d1, lift),
          out(i + 1, j, side, d1, lift));
      }
    }
  }
  // (past the passage's end, over the heap's back and on into the rock)
  const last = way.length - 1, y = pos[last][edges[0] * 3 + 1] + 0.004 * last, x0 = way[last].x;
  quad([x0, y, WEST_Z - CAP.wide], [x0, y, WEST_Z + CAP.wide], [x0 - CAP.wide, y, WEST_Z - CAP.wide],
    [x0 - CAP.wide, y, WEST_Z + CAP.wide]);
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(P), 3));
  g.setAttribute('color', floats(new Float32Array(C), 3));
  g.setAttribute('uv', floats(new Float32Array(U), 2));
  g.computeVertexNormals();
  return g;
}

/** Whether a ring's point `j` lies in the shaft's hole in the roof (over its foot, inside its radius). */
function inShaft(ring: number[], j: number): boolean {
  const x = ring[j * 3], y = ring[j * 3 + 1], z = ring[j * 3 + 2];
  const [sx, , sz] = shaftAt(Math.atan2(z - SHAFT.z, x - SHAFT.x), SHAFT.from);
  return y > SHAFT.from - 1 && Math.hypot(x - SHAFT.x, z - SHAFT.z) < Math.hypot(sx - SHAFT.x, sz - SHAFT.z) - 0.04;
}

/** The roof's height over (x, z) in the west leg, as its arch rises (before the rock's push out). */
function roofOver(x: number, z: number): number {
  const half = crackHalf(x), high = ARCH.high + (CRACK.high - ARCH.high) * (x < CRACK_FROM ? ease(CRACK_FROM, CRACK_TO, x) : 0);
  const c = Math.min(1, Math.abs(z - WEST_Z) / half) ** (1 / 0.42);
  return TUNNEL.rise + high * Math.sqrt(Math.max(0, 1 - c * c)) ** 0.62;
}

/** The shaft's radius and middle at height `y` round angle `a`: ragged, wider at its foot where the roof gave way,
 *  leaning toward the stair he came down. */
function shaftAt(a: number, y: number): [number, number, number] {
  const up = (y - SHAFT.from) / (SHAFT.top - SHAFT.from);
  const r = SHAFT.r * (1 + 0.32 * (1 - ease(0, 0.4, up)) ** 1.5 + 0.22 * (valueNoise3(Math.cos(a) * 1.4, y * 0.45,
    Math.sin(a) * 1.4, 491) - 0.5)) + 0.16 * (Math.round(valueNoise3(Math.cos(a), y * 1.3, Math.sin(a), 492) * 3) / 3)
    + 0.08 * valueNoise3(Math.cos(a) * 5, y * 4, Math.sin(a) * 5, 494);
  return [SHAFT.x + Math.cos(a) * r - (y - SHAFT.from) * SHAFT.lean, y, SHAFT.z + Math.sin(a) * r];
}

/** The shaft's rock: rings up from where it leaves the roof to its head, faces in, lighter toward the daylight. */
function shaft(): Geometry {
  const P: number[] = [], C: number[] = [], U: number[] = [], index: number[] = [], p = new Vec3();
  const wide = SHAFT.sides + 1;
  // (its foot's ring laid on the roof's arch under it, a hand into the passage, so the hole's edge is its own)
  const ring = (k: number): Vec3[] => {
    const y = SHAFT.from + (k / SHAFT.rows) * (SHAFT.top - SHAFT.from);
    return Array.from({ length: SHAFT.sides + 1 }, (_, n) => {
      const at = new Vec3(...shaftAt((n / SHAFT.sides) * TAU, k === 0 ? SHAFT.from : y));
      // (the foot a little wider and down under the roof's edge, so no gap shows between the hole's edge and it)
      if (k === 0) {
        // (its edge ragged where the roof broke away: level, it read as a lintel across the hole)
        const a = (n / SHAFT.sides) * TAU, bite = valueNoise3(Math.cos(a) * 2.5, 0.3, Math.sin(a) * 2.5, 495);
        at.y = Math.min(SHAFT.from, roofOver(at.x, at.z) - 0.1) - 0.15 + 0.55 * bite + 0.25 * (n % 2);
      }
      return at;
    });
  };
  for (let k = 0; k <= SHAFT.rows; k++) {
    for (const [n, q] of ring(k).entries()) {
      P.push(q.x, q.y, q.z);
      const shade: number[] = [];
      rockShade(p.copy(q), 0.15 + 0.5 * valueNoise3(q.x * 2, q.y * 2, q.z * 2, 493), shade);
      // (the daylight's: up its last metres the rock catches the sky, cold)
      // (and all the way down it a little, the sky's light reaching down: unlit, it read as a black box over the heap)
      const day = 1.5 + 0.8 * ease(SHAFT.from, SHAFT.top, q.y) + 1.2 * ease(SHAFT.top - 2.5, SHAFT.top, q.y);
      C.push(shade[0] * day * 0.94, shade[1] * day, shade[2] * day * 1.08);
      U.push((n / SHAFT.sides) * 2, q.y / 4);
    }
  }
  for (let k = 0; k < SHAFT.rows; k++) {
    for (let n = 0; n < SHAFT.sides; n++) {
      const a = k * wide + n, b = a + wide;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(P), 3));
  g.setAttribute('color', floats(new Float32Array(C), 3));
  g.setAttribute('uv', floats(new Float32Array(U), 2));
  g.setIndex(index);
  return creased(g, WALL_CREASE);
}

/** Roots hanging down the shaft from its head, where the ground over it gave way: tapering, kinked as they grew. */
function roots(rng: () => number): Geometry {
  const parts: Geometry[] = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * TAU + rng() * 0.5, long = 1.2 + rng() * 2.6, thick = 0.025 + rng() * 0.035;
    const [x0, y0, z0] = shaftAt(a, SHAFT.top - 0.15);
    const pts: Vec3[] = [];
    let x = x0 - Math.cos(a) * 0.08, z = z0 - Math.sin(a) * 0.08, y = y0;
    for (let n = 0; n <= 7; n++) {
      pts.push(new Vec3(x, y, z));
      // (out over the hole at first, then hanging, kinked)
      const hang = n / 7;
      x += -Math.cos(a) * 0.18 * (1 - hang) + (rng() - 0.5) * 0.12;
      z += -Math.sin(a) * 0.18 * (1 - hang) + (rng() - 0.5) * 0.12;
      y -= (long / 7) * (0.4 + hang);
    }
    parts.push(rootTube(pts, thick));
    // (a fine side root off it)
    if (rng() < 0.7) {
      const from = pts[2 + Math.floor(rng() * 3)], side: Vec3[] = [from.clone()];
      for (let n = 1; n <= 4; n++) {
        side.push(side[n - 1].clone().add(new Vec3((rng() - 0.5) * 0.2, -0.22 - rng() * 0.2, (rng() - 0.5) * 0.2)));
      }
      parts.push(rootTube(side, thick * 0.45));
    }
  }
  return mergeGeometries(parts);
}

/** A root along `pts`, `thick` m across at its head, tapering to a point. */
function rootTube(pts: Vec3[], thick: number): Geometry {
  const sides = 5, P: number[] = [], U: number[] = [];
  const rings = pts.map((q, i) => {
    const next = pts[Math.min(pts.length - 1, i + 1)], prev = pts[Math.max(0, i - 1)];
    const t = next.clone().sub(prev).normalize(), u = new Vec3(0, 1, 0).cross(t);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.normalize();
    const v = t.clone().cross(u), r = thick * (1 - i / (pts.length - 1)) ** 0.8 + 0.002;
    return Array.from({ length: sides + 1 }, (_, n) => {
      const a = (n / sides) * TAU;
      return q.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r);
    });
  });
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let n = 0; n < sides; n++) {
      for (const q of [rings[i][n], rings[i][n + 1], rings[i + 1][n], rings[i + 1][n], rings[i][n + 1], rings[i + 1][n + 1]]) {
        P.push(q.x, q.y, q.z);
        U.push(n / sides, i / rings.length);
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(P), 3));
  g.setAttribute('uv', floats(new Float32Array(U), 2));
  g.computeVertexNormals();
  return g;
}

/** The daylight falling down the shaft onto the heap: three planes crossed about its middle line, each faint light
 *  fading out to its edges and to the floor (its colour, additive: the light's share at each point), so it reads soft
 *  from every side (a cone's hard outline read as a pale door beyond the heap). */
function dayShaft(): Geometry {
  const across = 8, rows = 8, P: number[] = [], C: number[] = [];
  for (let plane = 0; plane < 3; plane++) {
    const turn = (plane / 3) * Math.PI, cx = Math.cos(turn), cz = Math.sin(turn);
    const at = (n: number, k: number): number[] => {
      const t = k / rows, u = (n / across) * 2 - 1, y = SHAFT.top - 0.4 - t * (SHAFT.top - 0.4 - TUNNEL.rise);
      const r = SHAFT.r * (0.75 + 0.45 * t), lean = Math.max(0, (y - SHAFT.from) * SHAFT.lean);
      const k2 = (1 - t) ** 1.2 * Math.min(1, t * 5) * (1 - u * u) ** 2;
      return [SHAFT.x - lean + cx * u * r, y, SHAFT.z + cz * u * r, k2];
    };
    for (let k = 0; k < rows; k++) {
      for (let n = 0; n < across; n++) {
        for (const [x, y, z, k2] of [at(n, k), at(n + 1, k), at(n, k + 1), at(n, k + 1), at(n + 1, k), at(n + 1, k + 1)]) {
          P.push(x, y, z);
          C.push(k2 * 0.55, k2 * 0.7, k2 * 0.9);
        }
      }
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(P), 3));
  g.setAttribute('color', floats(new Float32Array(C), 3));
  g.computeVertexNormals();
  return g;
}

/** Scree along the walls' foot where the rock has shed it, in the stone the steps are: none over the steps, and none
 *  where a body walks (the tunnel keeps one to `TUNNEL.half` of its middle line). */
function wallFoot(way: WayPoint[], rng: () => number): Geometry {
  const parts: Geometry[] = [];
  let seed = 1950;
  for (const [i, w] of way.entries()) {
    if (i % 2 || (w.x === 0 && w.z > TUNNEL.stairs[0] - 0.2 && w.z < TUNNEL.stairs[1] + 0.2)) continue;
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
  const g = shapes.plane(half * 2 + 0.6, high + 1, 10, 14).rotateY(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // (bulging back into the rock in the middle, ragged: flat, it read as a door beyond the heap)
    const y = p.getY(i) + foot + (high + 1) / 2, z = p.getZ(i), middle = 1 - (z / (half + 0.3)) ** 2;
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

/** The steps: blocks of dressed stone, each tread worn hollow at its middle and rounded at its nose, chipped along it,
 *  its riser under it, their ends running into the walls; grit gathered in the corners. */
function steps(rng: () => number): Geometry {
  const [from, to] = TUNNEL.stairs, n = TUNNEL.steps, tread = (to - from) / n, rise = TUNNEL.rise / n;
  const across = 14, wide = ARCH.half + 0.35;
  const pos: number[] = [], colour: number[] = [], uv: number[] = [];
  const put = (x: number, y: number, z: number, k: number, u: number, v: number): void => {
    pos.push(x, y, z);
    colour.push(k * 0.95, k * 0.95, k * 0.9);
    uv.push(u, v);
  };
  for (let k = 0; k < n; k++) {
    const z0 = from + tread * k, z1 = z0 + tread + 0.05, top = rise * (k + 1), under = rise * k - 0.04;
    // (each step's own wear: the hollow trodden into its middle, the nose rounded off, chips along it)
    const chips = Array.from({ length: across + 1 }, () => (rng() < 0.22 ? 0.02 + rng() * 0.04 : 0));
    const lean = (rng() - 0.5) * 0.012;
    const xAt = (j: number): number => -wide + (2 * wide * j) / across;
    // (the tread: three rows back from its nose; its height over the floor's for that step never above it, so his
    // feet stand on it as on the relief)
    const rows = [0, 0.05, 0.16, 1];
    const tread3 = (j: number, r: number): [number, number, number] => {
      const x = xAt(j), back = rows[r], z = z0 + 0.02 + back * (z1 - z0 - 0.02);
      const hollow = 0.022 * Math.exp(-((x / 0.75) ** 2)) * Math.sin(Math.PI * Math.min(1, back * 1.4));
      const nose = r === 0 ? 0.035 + chips[j] : r === 1 ? 0.01 + chips[j] * 0.4 : 0;
      const grain = valueNoise3(x * 3, k, z * 3, 461) * 0.008;
      return [x, top - hollow - nose - grain + lean * x, z];
    };
    for (let j = 0; j < across; j++) {
      for (let r = 0; r + 1 < rows.length; r++) {
        const a = tread3(j, r), b = tread3(j + 1, r), c = tread3(j, r + 1), d = tread3(j + 1, r + 1);
        const worn = (x: number): number => STEP_GREY * (0.82 + 0.3 * Math.exp(-((x / 0.8) ** 2))) * (r === 0 ? 0.9 : 1);
        for (const q of [a, c, b, b, c, d]) put(q[0], q[1], q[2], worn(q[0]), q[0], q[2]);
      }
    }
    // (the riser under its nose, a little uneven, darker, dirt along its foot)
    for (let j = 0; j < across; j++) {
      const ta = tread3(j, 0), tb = tread3(j + 1, 0);
      const za = z0 + valueNoise3(xAt(j) * 3, k, 0.2, 462) * 0.012, zb = z0 + valueNoise3(xAt(j + 1) * 3, k, 0.2, 462) * 0.012;
      const dark = STEP_GREY * 0.62, dirt = STEP_GREY * 0.45;
      const quad: [number, number, number, number][] = [
        [ta[0], ta[1], za, dark], [tb[0], tb[1], zb, dark], [ta[0], under, za, dirt],
        [tb[0], tb[1], zb, dark], [tb[0], under, zb, dirt], [ta[0], under, za, dirt],
      ];
      for (const [x, y, z, shade] of quad) put(x, y, z, shade, x, y);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(new Float32Array(pos), 3));
  g.setAttribute('color', floats(new Float32Array(colour), 3));
  g.setAttribute('uv', floats(new Float32Array(uv), 2));
  g.computeVertexNormals();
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
  return mergeGeometries([g, gritGeo]);
}

/** The crack's half width at x along the west leg (m): the passage's, drawn in to the crack's as it closes. */
function crackHalf(x: number): number {
  const crack = x < CRACK_FROM ? ease(CRACK_FROM, CRACK_TO, x) : 0;
  return ARCH.half + (CRACK.half - ARCH.half) * crack;
}

/** The rock fallen into the crack he came down, choking it (Kenneth's round 6: round 5's was "a neat vertical stack of
 *  identical faceted balls in a slot", placed, not fallen): broken slabs, wedges and split blocks of many sizes jammed
 *  across the passage's mouth into the crack, the largest low, each wedged into the walls either side and tilted as it
 *  came to rest; slabs lodged across the crack higher up as it narrows, where the daylight slips past them; scree and
 *  gravel spilled forward onto the tunnel's floor, thinning away from the face, a bank of dust at its foot, dust on
 *  every face that looks up. The way stays shut by the tunnel's bounds (`TUNNEL.end`). */
/** how new-broken the rockfall's pieces are (`rockPiece`'s `fresh`) */
const RUBBLE_FRESH = 0.55;

function rockfall(rng: () => number): Geometry {
  const parts: Geometry[] = [];
  const floorAt = (x: number, z: number): number => tunnelFloor(x, z);
  const angular: readonly RockKind[] = ['slab', 'wedge', 'block', 'block', 'slab', 'wedge', 'boulder'];
  let seed = 1801;
  // (round 8: the rock came down fresh, so its pieces are new-broken, sharp-edged and paler where they broke: the
  // heap read as soft grey lumps in the dark, "the boulders there need work")
  const add = (kind: RockKind, size: number, x: number, y: number, z: number, lean: number, dust: number,
    rows?: number): void => {
    const g = rockPiece(seed++, size, rng() * TAU, kind, dust, rows, RUBBLE_FRESH);
    g.rotateX((rng() - 0.5) * lean).rotateZ((rng() - 0.5) * lean).translate(x, y, z);
    parts.push(g);
  };
  // (the jam across the passage's mouth, a heap as it came to rest, no rows: pieces dropped where the heap's slope
  // stands over each spot across it, bigger low, set back and forward by a hand or two, tilted every way, the heap
  // lower at its sides where it ran down the walls; dark holes left between them. A first try in rows read as a
  // dry-stone wall.)
  const face = TUNNEL.end - 0.15, floor = floorAt(face, WEST_Z), top = floor + JAM.heap;
  for (let k = 0; k < JAM.pieces; k++) {
    const across = (rng() * 2 - 1), z = WEST_Z + across * (crackHalf(face) + 0.2);
    const heapTop = top - (top - floor) * 0.35 * across * across;
    const up = rng() ** 0.8, y = floor - 0.15 + (heapTop - floor) * up;
    const size = (JAM.low - (JAM.low - JAM.high) * up) * (0.55 + rng() * 0.8);
    const x = face + JAM.toe * (1 - up) ** 1.5 - rng() * 0.7, kind = angular[Math.floor(rng() * angular.length)];
    // (round 7: those set back into the heap show a face or two, so a row coarser; its front's large ones as before)
    const deep = x < face - 0.35;
    add(kind, size, x, y, z, 2.2, 0.15, size > 0.6 && !deep ? 4 : deep ? 2 : 3);
  }
  // (a few great slabs come down across the heap, leaning on it from the walls, a corner stuck out over the floor)
  for (let k = 0; k < JAM.slabs; k++) {
    const side = k % 2 ? 1 : -1, z = WEST_Z + side * (0.4 + rng() * 0.7), y = floor + 0.2 + rng() * 0.9;
    const g = rockPiece(seed++, 1 + rng() * 0.5, rng() * TAU, 'slab', 0.3, 4, RUBBLE_FRESH);
    g.rotateX(side * (0.35 + rng() * 0.4)).rotateZ((rng() - 0.5) * 0.9).translate(face - 0.1 - rng() * 0.3, y, z);
    parts.push(g);
  }
  // (round 15: under the shaft it came down, the heap stands highest, up into the shaft's foot; behind it the rock
  // fills the passage to its end)
  for (let k = 0; k < 22; k++) {
    const a = rng() * TAU, out = rng() ** 0.7, x = SHAFT.x + Math.cos(a) * out * 1.4, half = crackHalf(x);
    const z = WEST_Z + Math.max(-half, Math.min(half, Math.sin(a) * out * 1.6));
    const y = floor + (JAM.heap + 0.7) * (1 - out) ** 1.2 - 0.1;
    add(angular[Math.floor(rng() * angular.length)], 0.5 + rng() * 0.6 * (1 - out * 0.5), x, y, z, 2.2, 0.3, 3);
  }
  // (and its back, the passage's last metres filled near to the roof, so its end is never seen)
  for (let k = 0; k < 12; k++) {
    const x = CRACK_TO + 0.2 + rng() * 1.3, half = crackHalf(x), z = WEST_Z + (rng() - 0.5) * 2 * half * 0.8;
    add(angular[Math.floor(rng() * angular.length)], 0.7 + rng() * 0.5, x, floor + 0.3 + rng() * 1.6, z, 2.2, 0.15, 3);
  }
  // (stones caught on ledges up the shaft's sides, the daylight past them: a slab across it read as a lid)
  for (const [k, y] of [SHAFT.from + 2.2, SHAFT.from + 3.6, SHAFT.from + 5.1].entries()) {
    const a = k * 2.3 + 0.4, [x, , z] = shaftAt(a, y);
    const g = rockPiece(seed++, 0.45 + rng() * 0.2, rng() * TAU, 'wedge', 0.3, 2, RUBBLE_FRESH);
    g.translate(x - Math.cos(a) * 0.2, y, z - Math.sin(a) * 0.2);
    parts.push(g);
  }
  // (and the treads of the stair it brought down with it, broken, among the heap: the old builders' dressed stone)
  for (let k = 0; k < 7; k++) {
    const g = dressedBlock(seed++, 0.7 + rng() * 0.7, 0.2 + rng() * 0.06, 0.4 + rng() * 0.12, 1, 0.9);
    const x = face - 0.4 + rng() * 0.9, z = WEST_Z + (rng() - 0.5) * 2 * (crackHalf(x) - 0.4);
    const y = floor + 0.15 + (1 - (x - face + 0.4) / 0.9) * (0.4 + rng() * 1.1);
    g.rotateY(rng() * TAU).rotateX((rng() - 0.5) * 1.2).rotateZ((rng() - 0.5) * 1.2).translate(x, y, z);
    parts.push(g);
  }
  // (scree spilled forward onto the floor, thinning away from the face, angular)
  for (let k = 0; k < 46; k++) {
    const out = rng() ** 1.6 * 1.9, x = face + 0.35 + out, z = WEST_Z + (rng() - 0.5) * 2 * (ARCH.half - 0.25 - out * 0.25);
    const size = (0.07 + rng() ** 2 * 0.36) * (1 - out * 0.3);
    add(angular[Math.floor(rng() * angular.length)], size, x, floorAt(x, z), z, 0.6, 0.55, size > 0.25 ? 2 : 1);
  }
  // (gravel, fine, further out)
  for (let k = 0; k < 90; k++) {
    const out = rng() ** 1.3 * 2.8, x = face + 0.3 + out, z = WEST_Z + (rng() - 0.5) * 2 * (ARCH.half - 0.2);
    add(rng() < 0.5 ? 'block' : 'wedge', 0.025 + rng() * 0.045, x, floorAt(x, z) + 0.004, z, 1, 0.6, 0);
  }
  // (a bank of dust and grit at the face's foot, filling the gaps under the blocks)
  for (let k = 0; k < 5; k++) {
    const z = WEST_Z + (k / 4 - 0.5) * 2 * (ARCH.half - 0.5), x = face + 0.35 + rng() * 0.3;
    const bank = rockPiece(seed++, 0.9 + rng() * 0.5, rng() * TAU, 'river', 1, 2);
    bank.scale(1, 0.22, 1).translate(x, floorAt(x, z) - 0.02, z);
    parts.push(bank);
  }
  return daylit(mergeGeometries(parts));
}

/** The heap's faces under the shaft that look up, lit cold by the daylight falling down it (in their colours: the
 *  room's lights are its 10, and the day's is none of them). */
function daylit(g: Geometry): Geometry {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const out = Math.hypot(p.getX(i) - SHAFT.x, p.getZ(i) - SHAFT.z) / (SHAFT.r * 1.4);
    const lit = Math.max(0, n.getY(i)) * Math.max(0, 1 - out * out) * ease(TUNNEL.rise, TUNNEL.rise + 2.5, p.getY(i));
    // (and the rest a shade darker: under the lantern's warm light the fresh rock read near white)
    const k = 0.78;
    c.setXYZ(i, c.getX(i) * k * (1 + 1.1 * lit), c.getY(i) * k * (1 + 1.4 * lit), c.getZ(i) * k * (1 + 1.9 * lit));
  }
  return g;
}

/** Whether (x, z) is in the tunnel, past its mouth (the room holds the zoom close there). */
export const inTunnel = (x: number, z: number): boolean => z > TUNNEL.mouth + 0.3 && x > CRACK_TO - 1 && x < TUNNEL.half + 1;

/** What the tunnel gives the room. */
export interface Tunnel {
  /** its walls' foot, floor, steps and the rockfall, always drawn */
  group: Node;
  /** its walls' upper part and roof, cut away as the eye looks down from over it */
  roof: Node;
  /** its bounds, never shown: boxes of the wall's a body is kept out of, and the camera kept under its roof by */
  bounds: Node;
  /** where the lantern at the bend hangs, for its light */
  lanternAt: Vec3;
  /** how high its roof stands over the floor at the most (m): an eye over that is looking down on it */
  top: number;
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
  const { low, high, cap: over } = arches(way);
  const end = crackEnd(way);
  const walls = new Mesh(mergeGeometries([low, end, over]), M.rock);
  walls.receiveShadow = true;
  walls.name = 'tunnel walls';
  group.add(walls);
  const roof = new Mesh(high, M.rock);
  roof.receiveShadow = true;
  roof.name = 'tunnel roof';
  roofNode.add(roof);
  const floor = new Mesh(rockFloor(way), M.rock);
  floor.receiveShadow = true;
  floor.name = 'tunnel floor';
  group.add(floor);
  const stairs = new Mesh(steps(rng), M.stone);
  // (the tunnel's stone casts no shadow: the two lights that cast, the shaft's and the stone's, never reach into it,
  // and cast, its steps and rockfall were half of the chamber's shadow casters' triangles, round 7)
  stairs.receiveShadow = true;
  stairs.name = 'tunnel steps';
  group.add(stairs);
  const fallen = new Mesh(mergeGeometries([rockfall(rng), wallFoot(way, rng)]), M.stone);
  fallen.receiveShadow = true;
  fallen.name = 'rockfall';
  group.add(fallen);
  // (the shaft he came down, up through the roof over the heap: its rock, cut away with the roof; roots hanging from
  // its head; the sky at its head, the daylight falling down it onto the heap, faint)
  const up = new Mesh(shaft(), M.rock);
  up.receiveShadow = true;
  up.name = 'tunnel shaft';
  roofNode.add(up);
  const rooted = new Mesh(roots(rng), new LitMaterial({ color: 0x2c2018, roughness: 0.95 }));
  rooted.name = 'shaft roots';
  roofNode.add(rooted);
  const sky = new Mesh(shapes.circle(SHAFT.r * 1.9, 20).rotateX(Math.PI / 2)
    .translate(SHAFT.x - (SHAFT.top - SHAFT.from) * SHAFT.lean, SHAFT.top - 0.05, SHAFT.z),
  nearGlow(new UnlitMaterial({ color: new Color(0xa8c8e8).multiplyScalar(1.3) })));
  sky.name = 'shaft daylight';
  roofNode.add(sky);
  const fall = new Mesh(dayShaft(), nearGlow(new UnlitMaterial({
    color: new Color(0xffffff), vertexColors: true, transparent: true, opacity: 0.16, blending: AdditiveBlending,
    depthWrite: false, side: DoubleSide,
  })));
  fall.name = 'shaft light';
  fall.userData.noBake = true;
  // (cut away with the roof: from over it, it stood up out of the rock as a white beam)
  roofNode.add(fall);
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
  return { group, roof: roofNode, bounds: tunnelBounds(), lanternAt, top: TUNNEL.rise + ARCH.high + 0.8 };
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
  // (its roof, a band at a time, under the roof as drawn)
  for (let z = TUNNEL.mouth - 0.2; z < TUNNEL.north[1] + 0.5; z += 0.5) {
    box(-9, z, 3, z + 0.5, roofBase(z) + TUNNEL.high - 0.25, 12);
  }
  return node;
}
