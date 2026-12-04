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
  Color, floats, Geometry, LitMaterial, Mesh, Node, UnlitMaterial, Vec3,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mergeGeometries } from '../../engine/api/geometry/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { nearGlow } from '../../core/materials';
import { mulberry, TAU } from '../../util';
import { boxUVs } from '../props';
import { rockPiece, type RockKind } from './boulders';
import { ease, MOUTH, TUNNEL, TUNNEL_BOUNDS, tunnelFloor } from './shape';
import { bracket, lantern } from './lantern';

/** the bend's middle and radius (m): the north leg's middle line turns west round it into the west leg's */
const BEND = { x: -2, z: TUNNEL.stairs[1], r: 2 };
/** the west leg's middle (z), where the crack begins (x, the rubble's foot) and where it ends, closing (x) */
const WEST_Z = BEND.z + BEND.r, CRACK_FROM = TUNNEL.end - 0.3, CRACK_TO = TUNNEL.end - 2.8;
/** the passage as drawn: its walls' half width and its roof's height over its floor (m), out past the bounds */
const ARCH = { half: 1.6, high: TUNNEL.high, flare: [MOUTH.half + 0.35, MOUTH.high + 0.5] as const };
/** the crack at its end: its half width at the last, how high it runs (m) */
const CRACK = { half: 0.32, high: 7.2 };
/** samples along the way (m apart) and round the arch */
const ALONG = 0.22, ROUND = 18;
/** the daylight's sliver up the crack: how long it runs (m), down from the crack's head */
const SLIVER = { long: 3.4 };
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

/** The arch's half width and height at a way point: flared into the mouth's hole, narrowing into the crack. */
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
function arches(way: WayPoint[]): { low: Geometry; high: Geometry } {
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
      const pushed = j === 0 || j === ring - 1 ? 0.15 : 0.08 + 0.32 * lump + 0.22 * ledge + 0.1 * chip;
      // (out across by `side` along (ax, az), one long, and up by `oy`: read across by x alone, the west leg's
      // across is (0, az), and at the arch's foot `oy` near 0 the push was over a length of 1e-30, its points thrown
      // 10^15 m off, drawn as slabs across the chamber)
      const oy = j === 0 || j === ring - 1 ? 0 : Math.max(0, (up - base) / high) ** 2;
      const len = Math.hypot(side, oy) || 1;
      p.set(p.x + (ax * side / len) * pushed, p.y + (oy / len) * pushed, p.z + (az * side / len) * pushed);
      pos[i].push(p.x, p.y, p.z);
      rockShade(p, pushed, colour[i]);
      uv[i].push(w.s / 4, (side + 1) * half / 4 + p.y / 4);
    }
  }
  const sheet = (from: number, to: number): Geometry => {
    const P: number[] = [], C: number[] = [], U: number[] = [];
    const at = (i: number, j: number): void => {
      P.push(pos[i][j * 3], pos[i][j * 3 + 1], pos[i][j * 3 + 2]);
      C.push(colour[i][j * 3], colour[i][j * 3 + 1], colour[i][j * 3 + 2]);
      U.push(uv[i][j * 2], uv[i][j * 2 + 1]);
    };
    for (let i = 0; i + 1 < way.length; i++) {
      for (let j = from; j < to; j++) {
        // (wound to face in, toward the way's middle)
        at(i, j); at(i, j + 1); at(i + 1, j);
        at(i + 1, j); at(i, j + 1); at(i + 1, j + 1);
      }
    }
    // (the crack's end closed: its last ring drawn in to its middle line)
    const g = new Geometry();
    g.setAttribute('position', floats(new Float32Array(P), 3));
    g.setAttribute('color', floats(new Float32Array(C), 3));
    g.setAttribute('uv', floats(new Float32Array(U), 2));
    g.computeVertexNormals();
    return g;
  };
  const split = 4;
  const low = mergeGeometries([sheet(0, split), sheet(ring - 1 - split, ring - 1)]);
  low.computeVertexNormals();
  return { low, high: sheet(split, ring - 1 - split) };
}

/** The crack's end, closed: the last arch's ring drawn in to a ragged seam of rock. */
function crackEnd(way: WayPoint[]): Geometry {
  const w = way[way.length - 1], [half, high] = archAt(w), foot = footAt(w.x, w.z);
  const g = shapes.plane(half * 2 + 0.6, high + 1, 2, 6).rotateY(Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) + foot + (high + 1) / 2, z = p.getZ(i);
    p.setXYZ(i, w.x - 0.1 - valueNoise3(y * 0.8, z * 2, 0.4, 445) * 0.4, y, WEST_Z + z);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  const colour = new Float32Array(flat.attributes.position.count * 3).fill(ROCK * 0.6);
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
const RUBBLE_FRESH = 1;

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
    add(kind, size, x, y, z, 2.2, 0.35, size > 0.6 && !deep ? 4 : deep ? 2 : 3);
  }
  // (a few great slabs come down across the heap, leaning on it from the walls, a corner stuck out over the floor)
  for (let k = 0; k < JAM.slabs; k++) {
    const side = k % 2 ? 1 : -1, z = WEST_Z + side * (0.4 + rng() * 0.7), y = floor + 0.2 + rng() * 0.9;
    const g = rockPiece(seed++, 1 + rng() * 0.5, rng() * TAU, 'slab', 0.3, 4, RUBBLE_FRESH);
    g.rotateX(side * (0.35 + rng() * 0.4)).rotateZ((rng() - 0.5) * 0.9).translate(face - 0.1 - rng() * 0.3, y, z);
    parts.push(g);
  }
  // (behind the heap, deeper into the crack, the rock that fell first, and a few chockstones wedged higher up between
  // its walls: dark gaps over the heap's top let the eye up the crack to the daylight, Kenneth's "a sliver of faint
  // light high up where he came down")
  for (let k = 0; k < 8; k++) {
    const high = k >= 5, x = high ? CRACK_TO + 0.7 + rng() * 0.8 : CRACK_FROM - 0.2 - rng() * 1.2, half = crackHalf(x);
    const y = high ? floor + 4.2 + rng() * 1.6 : floor + 1 + rng() * 1.2;
    const size = Math.min(high ? 0.9 : 1.3, half * 2 * (1 + rng() * 0.3) + 0.1);
    add(rng() < 0.6 ? 'slab' : 'wedge', size, x, y, WEST_Z + (rng() - 0.5) * half, 1.4, 0.2, 2);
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
  return mergeGeometries(parts);
}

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
  const { low, high } = arches(way);
  const end = crackEnd(way);
  const walls = new Mesh(mergeGeometries([low, end]), M.rock);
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
  const fallen = new Mesh(rockfall(rng), M.stone);
  fallen.receiveShadow = true;
  fallen.name = 'rockfall';
  group.add(fallen);
  // (a sliver of daylight high up the crack, past the fallen rock: the way he came, out of reach)
  const day = nearGlow(new UnlitMaterial({ color: new Color(0xa8c8e8).multiplyScalar(0.9) }));
  // (ragged and thin, zigzagging up the crack's last metres over the jam: Kenneth's round 6, the faint light high up
  // where he came down; a short sliver of it alone showed over the old stack, a stray white mark)
  const sliver = shapes.plane(0.12, SLIVER.long, 1, 16);
  const sp = sliver.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const t = sp.getY(i) / SLIVER.long + 0.5, wide = Math.max(0, Math.sin(Math.PI * t)) ** 0.6;
    sp.setX(i, sp.getX(i) * wide + valueNoise3(0.3, t * 6, 0.7, 481) * 0.22 - 0.11);
  }
  const light = new Mesh(sliver.rotateY(Math.PI / 2), day);
  light.position.set(CRACK_TO + 0.3, TUNNEL.rise + CRACK.high - SLIVER.long / 2 - 0.2, WEST_Z);
  light.name = 'crack daylight';
  group.add(light);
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
