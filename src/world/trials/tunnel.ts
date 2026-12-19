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
import { nearGlow } from '../../core/effectGlow';
import { mulberry, TAU } from '../../util';
import { boxUVs } from '../rockGeo';
import { creased, rockPiece } from './boulders';
import { dressedBlock } from './dressed';
import {
  coverShape, laidStone, mortarSheet, outlineOf, type FacePoint, type LaidBlock, type LaidWall, type Sides,
} from './masonry';
import { ease, MOUTH, TUNNEL, TUNNEL_BOUNDS, tunnelFloor, UP_STAIR } from './shape';
import { bracket, lantern } from './lantern';
import { PORTAL } from './portal';

/** the bend's middle and radius (m): the north leg's middle line turns west round it into the west leg's */
const BEND = { x: -2, z: TUNNEL.stairs[1], r: 2 };
/** the stair up at the west leg's end: where its first riser stands (x), how many steps, each one's rise and tread,
 *  its half width between its walls, its walls' height over each tread and thickness (m) */
const UP = { ...UP_STAIR, cheek: 0.5, thick: 0.4 } as const;
/** how far the stair runs and how high it climbs (m) */
const UP_RUN = UP.steps * UP.tread, UP_RISE = UP.steps * UP.rise;
/** the west leg's middle (z), where it begins to narrow toward its end (x) and where it ends, past the stair's head
 *  in the mist (x) */
const WEST_Z = BEND.z + BEND.r, CRACK_FROM = TUNNEL.end - 0.5, CRACK_TO = UP.from - UP_RUN - 1.2;
/** the passage as drawn: its walls' half width and its roof's height over its floor (m), out past the bounds */
const ARCH = { half: 1.6, high: TUNNEL.high, flare: [MOUTH.half + 0.35, MOUTH.high + 0.5] as const };
/** Keep the irregular beds flush at the bracket, which stands halfway round the outer bend. */
const LAMP = { angle: Math.PI / 4, radius: BEND.r + ARCH.half + 0.12, y: TUNNEL.rise + 2.55 };
const lampX = BEND.x + Math.cos(LAMP.angle) * LAMP.radius, lampZ = BEND.z + Math.sin(LAMP.angle) * LAMP.radius;
/** the passage at its end over the stair's head: its half width and roof's height there (m) */
const CRACK = { half: 1.45, high: 3.1 };
/** the mist the stair goes up into: how many veils hang across it, the first's x and how far apart (m), the first's
 *  strength and the last's (a share of white), how far up from the steps it lies thickest (m) and its colour */
// (round 27, Kenneth of the stair's head: "also too bright", a white hole: its last veil 0.95 strong, now 0.32)
const MIST = { veils: 7, first: UP.from - 2.1, apart: 0.46, near: 0.08, far: 0.32, low: 1.3, color: 0xd6ecff } as const;
/** samples along the way (m apart) and round the arch (round 15: at 0.22 and 18, its facets read as big flat planes
 *  in the lantern's light, Kenneth's 330 "walls in tunnel need work") */
const ALONG = 0.15, ROUND = 30;
/** where the walls' faces meeting at a point are creased rather than smoothed (rad) */
const WALL_CREASE = 0.5;
/** the passage's strata: beds a metre (up), how far each bed's lip stands out (m) */
const STRATA = { beds: 0.94, lip: 0.15 } as const;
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
  // Start the rough vault inside the stonework. Its flared edge used to project through the arch face.
  line(0, TUNNEL.mouth, 0, BEND.z);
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

/** the arch's row its walls' upper part ends at, either side (of `ROUND` + 3 round it): over it the roof, under it
 *  the walls, which stand from above (from play, "why I only see half the wall?": cut with the roof from its fourth
 *  row, a wall stood half its height from above, the room's black over it) */
const WALLS_UP_TO = 9;

/** The walls and roof: an arch swept along the way, pushed out by the rock's noise, split into its foot (`low`, kept
 *  from every view), its walls' upper part (`upper`, kept from above too, where the houses' rule opens it) and its
 *  roof (`high`, cut away as the eye looks down from over it). */
function arches(way: WayPoint[]): { low: Geometry; upper: Geometry; high: Geometry; tops: WallTops } {
  const ring = ROUND + 3;
  const pos: number[][] = way.map(() => []), colour: number[][] = way.map(() => []), uv: number[][] = way.map(() => []);
  const p = new Vec3();
  for (const [i, w] of way.entries()) {
    const [half, high] = archAt(w), foot = footAt(w.x, w.z), base = roofBase(w.z, w.x);
    // (across: to the way's right as it runs from the mouth, so the arch rises up its right wall and down its left)
    const ax = -w.tz, az = w.tx;
    // Keep the stonework's broad opening and blend to the lower natural vault behind it.
    const vault = ease(TUNNEL.mouth + 0.7, TUNNEL.stairs[1], w.z);
    const bend = ease(BEND.z - 1.7, BEND.z, w.z) * ease(BEND.x - 1.7, BEND.x, w.x);
    // Follow the arch from one wall over the crown to the other. Adding height to
    // horizontal position reversed the texture halfway over and pinched it into a streak.
    let across = 0, lastSide = 0, lastUp = 0;
    for (let j = 0; j < ring; j++) {
      let side: number, up: number;
      if (j === 0) [side, up] = [1, foot];
      else if (j === ring - 1) [side, up] = [-1, foot];
      else {
        const t = (j - 1) / (ring - 3), a = t * Math.PI, c = Math.cos(a), s = Math.sin(a);
        // Distribute samples down the flanks. A superellipse left almost a metre between
        // the lowest rows and stretched the centre pair across half the roof.
        const broad = Math.sign(c) * Math.abs(c) ** 0.42;
        side = broad + (c * (1 + 0.29 * s * s) - broad) * vault;
        up = base + high * s ** (0.62 + 0.38 * vault);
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
      const dip = valueNoise3(p.x * 0.24, 0.5, p.z * 0.24, 434);
      const bed = p.y * STRATA.beds + 1.7 * dip + 0.19 * p.x;
      const inBed = bed - Math.floor(bed);
      const seam = 1 - ease(0, 0.29, Math.min(inBed, 1 - inBed));
      // Recess each joint under a projecting shelf. Fractures cut obliquely through several beds.
      const split = Math.abs(valueNoise3(p.x * 0.68, p.y * 0.18, p.z * 0.68, 435) - 0.5);
      const cleft = 1 - ease(0.01, 0.135, split);
      const bedDepth = STRATA.lip * (seam - 0.36 * ease(0.1, 0.82, inBed));
      const relief = 0.42 * lump + 0.14 * ledge + 0.1 * chip + bedDepth + 0.16 * cleft;
      // Seal the foot against the floor. Inside the elbow the arch must stop short of the bend axis.
      const rise = ease(0, 0.6, up - base);
      const inner = bend * ease(0, 0.75, side);
      const seat = 1 - ease(0.38, 1.28, Math.hypot(p.x - lampX, p.z - lampZ, p.y - LAMP.y));
      const rough = 0.15 + (Math.min(0.75, relief) - 0.15) * (0.42 + 0.58 * vault);
      const pushed = 0.15 + rise * ((rough - 0.15) * (1 - inner) + inner * 0.07) * (1 - seat) + 0.14 * seat;
      // (out across by `side` along (ax, az), one long, and up by `oy`: read across by x alone, the west leg's
      // across is (0, az), and at the arch's foot `oy` near 0 the push was over a length of 1e-30, its points thrown
      // 10^15 m off, drawn as slabs across the chamber)
      const oy = j === 0 || j === ring - 1 ? 0 : Math.max(0, (up - base) / high) ** 2;
      const len = Math.hypot(side, oy) || 1;
      p.set(p.x + (ax * side / len) * pushed, p.y + (oy / len) * pushed, p.z + (az * side / len) * pushed);
      pos[i].push(p.x, p.y, p.z);
      const damp = 0.38 * (1 - ease(0, 0.65, up - base));
      rockShade(p, pushed + damp + 0.31 * seat + (0.22 * seam + 0.25 * cleft) * (1 - 0.65 * inner), colour[i]);
      if (j > 1) across += Math.hypot((side - lastSide) * half, up - lastUp);
      else across = up - base;
      lastSide = side;
      lastUp = up;
      uv[i].push(w.s / 3.8, across / 3.8);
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
  const top = (j: number) => pos.map((row) => new Vec3(row[j * 3], row[j * 3 + 1], row[j * 3 + 2]));
  const upper = mergeGeometries([sheet(split, WALLS_UP_TO), sheet(ring - 1 - WALLS_UP_TO, ring - 1 - split)]);
  const high = sheet(WALLS_UP_TO, ring - 1 - WALLS_UP_TO);
  return { low, upper, high, tops: { right: top(split), left: top(ring - 1 - split) } };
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
  // Slabs calved from the outer bend. Bury their backs in the wall and their feet below the
  // walking surface, leaving the width between the bounds clear and the lantern above exposed.
  const rubble = mulberry(817);
  for (let i = 0; i < 12; i++) {
    const a = (i + rubble()) * Math.PI / 24;
    const size = 0.48 + 0.85 * rubble(), r = BEND.r + ARCH.half + 0.33;
    const kind = i % 3 === 0 ? 'slab' : i % 2 ? 'wedge' : 'boulder';
    const piece = rockPiece(8100 + i, size, rubble() * TAU, kind, 0.16, 2, 0.46);
    parts.push(piece.scale(0.61, 1.28, 1.38).rotateX((rubble() - 0.5) * 0.55).rotateY(-a)
      .translate(BEND.x + r * Math.cos(a), TUNNEL.rise - 0.06, BEND.z + r * Math.sin(a)));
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
    const k = ROCK * (1.15 + 0.38 * worn) * (0.85 + 0.3 * valueNoise3(x * 1.5, 0.7, z * 1.5, 452));
    colour.push(k * 0.9, k * 0.93, k);
    uv.push(x / 1.9, z / 1.9);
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
/** a step down's tread as a wall's covers, from where it starts and how deep it is: between the walls, its nose and
 *  back left out (worn round as feet wore them) */
const treadDownFace = coverShape('tunnel step down', ([z0, tread], x, y) =>
  Math.abs(x) < ARCH.half - 0.25 && y > z0 + TREAD_EDGE.back && y < z0 + tread - TREAD_EDGE.nose);

/** a step up's tread as a wall's covers, from its middle along the stair: across the stair its z, along it its x */
const treadUpFace = coverShape('tunnel step up', ([x], z, along) =>
  Math.abs(z - WEST_Z) < UP.half - 0.06
  && along > x - UP.tread / 2 + TREAD_EDGE.back && along < x + UP.tread / 2 - TREAD_EDGE.nose);

/** The stair up's step under a point x along it, from the floor at its foot (m). */
const upTreadAt = (floor: number, x: number): number => x > UP.from ? floor
  : floor + UP.rise * Math.min(UP.steps, Math.floor((UP.from - x) / UP.tread) + 1);

/** The stair up's walls' top along its slope, over the steps' noses by the wall's height (m). */
const upWallTop = (floor: number, x: number): number => floor + UP.cheek + UP.rise * (1 + (UP.from - x) / UP.tread);

/** a stair up's side wall as a wall's covers, from the floor at its foot: its face between the treads and the
 *  coping's overhang, over the stair's run */
const stairWallFace = coverShape('tunnel stair wall', ([floor], x, y) => {
  const head = UP.from - UP_RUN, foot = UP.from + 0.02;
  return x > head + 0.05 && x < Math.min(foot, UP.from) - 0.02 && y > upTreadAt(floor, x) + 0.03
    && y < upWallTop(floor, x) - 0.04;
});

function steps(rng: () => number): { geometry: Geometry; walls: LaidWall[] } {
  const [from, to] = TUNNEL.stairs, n = TUNNEL.steps, tread = (to - from) / n, rise = TUNNEL.rise / n;
  const wide = ARCH.half + 0.35, parts: Geometry[] = [], walls: LaidWall[] = [], half = STEP_LAID.joint / 2;
  let seed = 1601;
  for (let k = 0; k < n; k++) {
    const z0 = from + tread * k, top = rise * (k + 1) - 0.004, h = top + 0.4;
    // (two or three across, never a joint where the last step had one)
    const cuts = rng() < 0.5 ? [-0.3 - rng() * 0.4, 0.3 + rng() * 0.4] : [(rng() - 0.5) * 0.8];
    const edges = [-wide, ...cuts, wide], blocks: LaidBlock[] = [];
    for (let e = 0; e + 1 < edges.length; e++) {
      const x0 = edges[e], x1 = edges[e + 1], tint = 0.82 + rng() * 0.2;
      const head = Math.min(h, TREAD_HEAD), across = x1 - x0 - STEP_LAID.joint, middle = z0 + tread / 2 + 0.03;
      parts.push(dressedBlock(seed++, across, head, tread + 0.06, STEP_LAID.wear, tint * STEP_GREY / 0.26, undefined, TREAD_ROUND)
        .rotateX((rng() - 0.5) * 0.008).translate((x0 + x1) / 2, top - head / 2, middle));
      if (h > head) parts.push(footing(across, tread + 0.06, top - h, top - head, (x0 + x1) / 2, middle));
      blocks.push({ outline: boxOutline(x0 + half, z0, x1 - half, z0 + tread), proud: 0, name: `step ${k} stone ${e}` });
    }
    for (const cut of cuts) parts.push(mortarStrip(cut, top, z0 + tread / 2, 0.03, tread + 0.06, 'z'));
    walls.push({
      name: `tunnel steps down, step ${k}`, origin: [0, top, 0], across: [1, 0, 0], up: [0, 0, 1], out: [0, 1, 0],
      joint: STEP_LAID.joint, mortarBack: TREAD_MORTAR.back, blocks,
      // (its tread between the walls, its nose and its back left out: worn round as feet wore them)
      covers: treadDownFace(z0, tread),
    });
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
  return { geometry: mergeGeometries([...parts, gritGeo]), walls };
}

/** the steps down's stones as laid (round 19, `lab masonry` over the rest of the tunnel): their joint (m) and wear (they
 *  were laid 2 cm apart and worn 0.95, their joints dark gaps a hand wide as the stair up's were before round 17) */
const STEP_LAID = { joint: 0.008, wear: 0.25 } as const;
/** the mortar under the treads' joints: how far under the tread its top stands (m) */
const TREAD_MORTAR = { back: 0.03, grey: 0.13 } as const;
/** a tread's edges `lab masonry` leaves out, worn round where feet came down: its nose's and its back's (m) */
const TREAD_EDGE = { nose: 0.07, back: 0.04 } as const;

/** how deep a step's stone is dressed (m): below it a plain footing, hidden, down into the rock. Dressed whole down to
 *  the rock, a tall step's sides had a row every 20 cm, and its worn edge sloped from its top down to the first: a joint
 *  read in `lab masonry` as a groove 5 to 23 cm deep, and looked a hand wide */
const TREAD_HEAD = 0.45;
/** how round a step's stone is at its edges (m): at the dressed stone's own 4.5 cm, with a row of points every 11 cm,
 *  its edge was cut back as a slope from its top's last row to its side's first, and its joints read as grooves 5 to 23
 *  cm deep and 3 cm wide where they were laid 8 mm apart (`lab masonry`, round 19) */
const TREAD_ROUND = 0.012;

/** A step's plain footing under its dressed head, `wide` along x by `long` along z, from `bottom` up to `top`, drawn in
 *  a centimetre either side so it never shows past the head, its middle at (x, z). */
function footing(wide: number, long: number, bottom: number, top: number, x: number, z: number): Geometry {
  const g = shapes.box(wide - 0.02, top - bottom + 0.01, long - 0.02).translate(x, (top + bottom) / 2, z).toNonIndexed();
  g.setAttribute('color', floats(new Float32Array(g.attributes.position.count * 3).fill(0.1), 3));
  g.setAttribute('uv', floats(new Float32Array(g.attributes.position.count * 2), 2));
  g.computeVertexNormals();
  return g;
}

/** A box's outline on a face, from (x0, y0) to (x1, y1). */
const boxOutline = (x0: number, y0: number, x1: number, y1: number): FacePoint[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Mortar under a tread's joint at `at` across it (x, or z where `along` is 'x'), its top `TREAD_MORTAR.back` under the
 *  tread at `top`, `wide` across and `long` along it, its middle along it at `middle`. */
function mortarStrip(at: number, top: number, middle: number, wide: number, long: number, along: 'x' | 'z'): Geometry {
  const high = 0.04, y = top - TREAD_MORTAR.back - high / 2;
  const g = (along === 'z' ? shapes.box(wide, high, long).translate(at, y, middle)
    : shapes.box(long, high, wide).translate(middle, y, at)).toNonIndexed();
  g.setAttribute('color', floats(new Float32Array(g.attributes.position.count * 3).fill(TREAD_MORTAR.grey), 3));
  g.setAttribute('uv', floats(new Float32Array(g.attributes.position.count * 2), 2));
  g.computeVertexNormals();
  return g;
}


/** the walls either side of the stair up: a course's height and a block's length (m), the coping's thickness and how
 *  far it overhangs the wall's faces (m) */
const UP_WALL = { course: 0.38, block: 0.8, coping: 0.17, over: 0.05 } as const;

/** the stair up's treads: the joint between two stones (m), how worn their edges are, how deep feet have worn their
 *  middles (m) and how wide that saddle is either way from the stair's middle (m), how much a stone's top may stand
 *  off its neighbour's (m), the share of steps laid in three stones and of stones cracked through, the crack's gap (m)
 *  and how far its far half is turned and sunk (rad, m) (Kenneth: "stair have too big gaps, and need a bit more
 *  detail": the joints were 2 cm with 6 cm of worn edge either side, read as gaps a hand wide) */
const TREAD = {
  joint: 0.006, wear: 0.2, saddle: 0.024, wide: 0.5, off: 0.006, three: 0.35, cracked: 0.28,
  gap: 0.007, askew: 0.012, sunk: 0.004,
  /** the nose's chips: how far in from its edge they reach and how deep they go (m); the top's undulation (m) */
  chip: 0.05, chipDeep: 0.03, rough: 0.004,
} as const;
/** the stair's walls: the joint between their blocks (m) and how worn their edges are */
const UP_JOINT = { joint: 0.006, wear: 0.38 } as const;
/** the walls' blocks as laid (round 19, `lab masonry`): their joint (m), wear and edge's rounding, and their mortar */
const UP_LAID = { joint: 0.012, wear: 0.2, round: 0.015 } as const;
const UP_MORTAR = { joint: UP_LAID.joint, back: 0.03, grey: 0.15 } as const;

/** A tread's stone `w` along the stair by `h` by `d` across, its middle at (x, y, z): its top worn down in a saddle
 *  where feet went, deepest toward its nose (the side toward the stair's foot), turned `turn` about its upright. */
function treadStone(seed: number, w: number, h: number, d: number, at: Vec3, turn: number, tint: number): Geometry {
  const c = Math.cos(turn), s = Math.sin(turn);
  return dressedBlock(seed, w, h, d, TREAD.wear, tint, (v) => {
    const wz = at.z + v.z - WEST_Z, nose = Math.max(0, Math.min(1, v.x / w + 0.5));
    const top = Math.max(0, 1 - (h / 2 - v.y) / 0.06);
    const dip = TREAD.saddle * Math.exp(-((wz / TREAD.wide) ** 2)) * (0.35 + 0.65 * nose) * top;
    // (its nose chipped where boots knocked it, its top undulating a little: smooth, the treads read as plaster)
    const edge = top * Math.max(0, 1 - (w / 2 - v.x) / TREAD.chip);
    const knock = Math.max(0, valueNoise3(at.x * 3 + v.z * 9, 0.4, at.z + v.z * 9, seed) - 0.5) * 2;
    const rough = TREAD.rough * (valueNoise3(v.x * 8 + at.x, 0.7, (at.z + v.z) * 8, seed + 3) - 0.5) * top;
    v.y -= edge * edge * knock * TREAD.chipDeep + rough;
    const x = v.x * c - v.z * s, z = v.x * s + v.z * c;
    v.set(at.x + x, at.y + v.y - dip, at.z + z);
  }, TREAD_ROUND);
}

/** One step's stones across the stair, `x` its middle along it, `top` its tread's height: two or three, the joints
 *  wandering, some cracked through into two halves a hair apart, the far one turned and sunk a little. */
function stepStones(rng: () => number, seed: number, x: number, top: number, floor: number, laid: LaidBlock[]): Geometry[] {
  const parts: Geometry[] = [], back = x + UP.tread / 2, nose = x - UP.tread / 2;
  const count = rng() < TREAD.three ? 3 : 2, cuts = [-UP.half];
  for (let k = 1; k < count; k++) cuts.push(-UP.half + (2 * UP.half * k) / count + (rng() - 0.5) * UP.half * 0.5);
  cuts.push(UP.half);
  const deep = 0.35, w = UP.tread + 0.03;
  for (let k = 0; k < count; k++) {
    const z0 = cuts[k], z1 = cuts[k + 1], tint = 0.76 + rng() * 0.34;
    const stoneTop = top + (rng() - 0.5) * 2 * TREAD.off, h = stoneTop - floor + deep;
    const pieces: [number, number][] = [[z0, z1]];
    if (rng() < TREAD.cracked && z1 - z0 > 0.5) {
      const at = z0 + (z1 - z0) * (0.35 + rng() * 0.3);
      pieces.splice(0, 1, [z0, at - TREAD.gap / 2], [at + TREAD.gap / 2, z1]);
      parts.push(mortarStrip(WEST_Z + at, top, x, 0.03, w, 'x'));
    }
    if (k) parts.push(mortarStrip(WEST_Z + z0, top, x, 0.03, w, 'x'));
    for (const [n, [a, b]] of pieces.entries()) {
      const head = Math.min(h, TREAD_HEAD), sunk = n ? TREAD.sunk : 0, long = b - a - TREAD.joint;
      const middle = new Vec3(x, stoneTop - head / 2 - sunk, WEST_Z + (a + b) / 2);
      const turn = n ? (rng() - 0.5) * 2 * TREAD.askew : 0;
      parts.push(treadStone(seed + k * 7 + n, w, head, long, middle, turn, tint));
      if (h > head) parts.push(footing(w, long, stoneTop - h, stoneTop - head - sunk, x, middle.z));
      const half = TREAD.joint / 2;
      laid.push({ outline: boxOutline(WEST_Z + a + half, nose, WEST_Z + b - half, back), proud: middle.y + head / 2 - top,
        name: `stone ${k}${pieces.length > 1 ? (n ? 'b' : 'a') : ''}` });
    }
  }
  return parts;
}

/**
 * The old stair up at the west leg's end, the way he came down (round 15: the rockfall and the shaft over it read as
 * a cave-in, not as the way from the ruins): blocks of the builders' dressed stone, two or three across each step at
 * joints set off from the last, tight, solid down into the floor, worn hollow where feet went and some cracked through
 * (`stepStones`); either side a wall of blocks laid in courses, joint over joint,
 * its top cut along the stair's slope under one coping running up it (Kenneth's round 16: a block and a coping stone a
 * step read as stacked plates); each face lit colder and paler the higher up it stands, the mist's glow on it. A body
 * is kept off it at its foot by the tunnel's bounds (`TUNNEL.end`).
 */
function upStair(rng: () => number): { geometry: Geometry; walls: LaidWall[] } {
  const parts: Geometry[] = [], treads: LaidWall[] = [];
  const floor = TUNNEL.rise;
  let seed = 1801;
  for (let k = 0; k < UP.steps; k++) {
    const x = UP.from - UP.tread * (k + 0.5), top = floor + UP.rise * (k + 1), blocks: LaidBlock[] = [];
    parts.push(...stepStones(rng, seed, x, top, floor, blocks));
    seed += 24;
    // (its tread as laid, seen from above: across the stair its z, along it its x; its nose toward the stair's foot)
    treads.push({
      name: `tunnel stair up, step ${k}`, origin: [0, top, 0], across: [0, 0, 1], up: [1, 0, 0], out: [0, 1, 0],
      joint: TREAD.joint + TREAD.gap, mortarBack: TREAD_MORTAR.back, blocks,
      covers: treadUpFace(x),
    });
  }
  // (the walls' top along the slope: over the stair's noses by the wall's height)
  const line = (x: number): number => upWallTop(floor, x);
  const head = UP.from - UP_RUN, foot = UP.from + 0.02, slope = UP.rise / UP.tread;
  const walls: LaidWall[] = [...treads];
  for (const side of [-1, 1]) {
    const z = WEST_Z + side * (UP.half + UP.thick / 2);
    // (each block laid as masonry, `masonry.ts`: its cell drawn in by half a joint, its top cut to the slope where
    // the slope comes under it, mortar behind its joints, flush with its neighbours' faces; laid 6 mm apart and worn
    // 0.38 its joints read as dark gaps)
    const face = WEST_Z + side * UP.half, back = side as 1 | -1, half = UP_LAID.joint / 2, blocks: LaidBlock[] = [];
    const topAt = (x: number, y1: number): number => Math.min(y1 - half, line(x) - 0.01);
    for (let c = 0, y0 = floor - 0.3; y0 < line(head); c++, y0 += UP_WALL.course) {
      const y1 = y0 + UP_WALL.course;
      // (its joints from its foot end up, each block's length its own, the last met at the stair's head; the course
      // run to the stair's foot, its blocks cut to the slope, none left under 3 cm tall)
      const joints = [foot];
      for (let x = foot - (c % 2 ? UP_WALL.block / 2 : UP_WALL.block * (0.85 + rng() * 0.3)); x > head + 0.2;
        x -= UP_WALL.block * (0.85 + rng() * 0.3)) joints.push(x);
      joints.push(head);
      for (let j = 0; j + 1 < joints.length; j++) {
        const hi = joints[j], lo = joints[j + 1];
        // (its top and foot along it, 8 points: the slope's cut may meet the course's top part way)
        // Stop the block where the coping crosses this course. Extending a flattened
        // wedge to the next joint left its top and mortar sticking out of the rail.
        const bottom = y0 + half;
        const end = Math.min(hi - half, lo + (line(lo) - 0.01 - bottom - 0.018) / slope);
        if (end - lo - half < 0.035) continue;
        const xs = Array.from({ length: 8 }, (_, i) => lo + half + ((end - lo - half) * i) / 7);
        const sides: Sides = { a: xs.map((x) => [x, topAt(x, y1)]), b: xs.map((x) => [x, bottom]) };
        parts.push(laidStone(sides, { seed: seed++, deep: UP.thick, wear: UP_LAID.wear, tint: 0.82 + rng() * 0.18,
          round: UP_LAID.round }, face, back));
        parts.push(mortarSheet(sides, face, back, UP_MORTAR));
        blocks.push({ outline: outlineOf(sides), proud: 0, name: `course ${c} at x ${lo.toFixed(2)}` });
      }
    }
    walls.push({
      name: `tunnel stair, ${side < 0 ? 'south' : 'north'} wall`, origin: [0, 0, face], across: [1, 0, 0], up: [0, 1, 0],
      out: [0, 0, -side], joint: UP_LAID.joint, mortarBack: UP_MORTAR.back, blocks,
      // (its face between the treads and the coping's overhang, over the stair's run)
      covers: stairWallFace(floor),
    });
    // (the coping, in long stones laid up the slope, each a hair over the wall's cut top)
    const pieces = 3, along = (foot - head) / pieces, tilt = Math.atan(slope);
    for (let p = 0; p < pieces; p++) {
      const x1 = foot - p * along, x0 = x1 - along, mx = (x0 + x1) / 2;
      const long = along / Math.cos(tilt) - UP_JOINT.joint;
      parts.push(dressedBlock(seed++, long, UP_WALL.coping, UP.thick + UP_WALL.over * 2, UP_JOINT.wear, 1.05)
        .rotateZ(-tilt).translate(mx, line(mx) + UP_WALL.coping / 2 / Math.cos(tilt) - 0.02, z));
    }
  }
  return { geometry: misted(mergeGeometries(parts)), walls };
}

/** The stair's faces lit by the mist it goes up into: paler and colder the higher up it they stand, as a glow in
 *  their colours (the room's lights are its 10, and the mist's is none of them). */
function misted(g: Geometry): Geometry {
  const p = g.attributes.position, c = g.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const lit = ease(UP.from - 0.6, UP.from - UP_RUN + 0.4, p.getX(i));
    // (round 27: half as pale as before, the steps read up into the mist)
    c.setXYZ(i, c.getX(i) * (1 + 0.65 * lit), c.getY(i) * (1 + 0.8 * lit), c.getZ(i) * (1 + 1.05 * lit));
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

/** The walls' cut tops along the way, each way point's on its right and its left (as `arches` runs across). */
interface WallTops { right: Vec3[]; left: Vec3[] }

/** the caps over the walls' cut tops, seen from above with the roof cut away: how far out from a wall's top they're the
 *  rock's own (m), its columns, how far out they're its shade before fading to the room's black (m), how far they
 *  reach in that black (m: over all that stands round the tunnel lower than them, the island's floor run in under the
 *  cavern's front, its cliffs and crystals, which showed round it as he came down to the chamber) and in how many more
 *  columns, how rough their top is (m), and how near the passage they may come (m, past its walls' half width) */
const CAP = { out: 3.4, columns: 8, shaded: 0.9, far: 30, farColumns: 5, rough: 0.14, clear: 0.02 } as const;

/** How far out from its wall the cap's column `k` lies (m): even over the rock's own, spreading out over the black. */
function capAt(k: number): number {
  if (k <= CAP.columns) return (CAP.out * k) / CAP.columns;
  return CAP.out + (CAP.far - CAP.out) * ((k - CAP.columns) / CAP.farColumns) ** 1.5;
}

/** How far out from `top` along (dx, dz) a cap may reach before it comes over the passage or the chamber (m): the
 *  north leg's west caps and the west leg's south ones meet beside the bend, and one laid there whole hung over the
 *  other's passage; the west leg's north caps reached past the portal's face over the chamber's floor, which shows
 *  from the steps' head on (from play, a black slab over the floor beside the arch: "its good but bugs"). */
function capReach(way: WayPoint[], top: Vec3, dx: number, dz: number): number {
  // (cut at the portal's face exactly: the far columns are metres apart)
  const toFace = dz < 0 ? Math.max(0, (PORTAL.z - top.z) / dz) : Infinity;
  return Math.min(toFace, passageReach(way, top, dx, dz));
}

/** How far out from `top` along (dx, dz) a cap may reach before it comes over the passage (m). */
function passageReach(way: WayPoint[], top: Vec3, dx: number, dz: number): number {
  for (let k = 1; k <= CAP.columns + CAP.farColumns; k++) {
    const t = capAt(k), x = top.x + dx * t, z = top.z + dz * t;
    for (const w of way) {
      const near = archAt(w)[0] + CAP.clear;
      if ((x - w.x) ** 2 + (z - w.z) ** 2 < near * near) return capAt(k - 1);
    }
  }
  return CAP.far;
}

/**
 * The caps over the walls' cut (Kenneth's 364: from above, "the walls end as paper-thin sheets sticking up"): from each
 * wall's top as cut, rock laid level out over the dark round the passage, so a wall seen from above is the face of rock
 * cut through, its top the rock's own, fading to the room's black. Shown only as the roof is cut away (the eye over
 * it, everything round it dark), as a cutaway: the passage carved out of a slab of rock.
 */
function caps(way: WayPoint[], tops: WallTops): Geometry {
  const parts: Geometry[] = [];
  for (const [side, row] of [[1, tops.right], [-1, tops.left]] as const) {
    const columns = CAP.columns + CAP.farColumns;
    const P: number[] = [], C: number[] = [], U: number[] = [], index: number[] = [], wide = columns + 1;
    for (const [i, w] of way.entries()) {
      // (out from the wall: to the way's right as `arches` lays it, or its left)
      const dx = -w.tz * side, dz = w.tx * side, top = row[i];
      const reach = capReach(way, top, dx, dz);
      for (let k = 0; k <= columns; k++) {
        const t = Math.min(reach, capAt(k)), x = top.x + dx * t, z = top.z + dz * t;
        const lump = k ? CAP.rough * (valueNoise3(x * 0.9, 0.3, z * 0.9, 451) - 0.35) : 0;
        P.push(x, top.y + lump, z);
        U.push(x / 4, z / 4);
        // (the rock's grey at the wall's lip, darker out over the slab, the room's black at its edge)
        const k2 = ROCK * 0.55 * (1 - ease(CAP.shaded, CAP.out, t)) * (0.8 + 0.4 * valueNoise3(x, 0.7, z, 452));
        C.push(k2 * 0.86, k2 * 0.92, k2);
      }
    }
    for (let i = 0; i + 1 < way.length; i++) {
      for (let k = 0; k < columns; k++) {
        const a = i * wide + k, b = a + 1, c = a + wide, d = c + 1;
        // (wound to face up: out to the right runs the other way round to out to the left)
        if (side > 0) index.push(a, b, c, b, d, c);
        else index.push(a, c, b, b, c, d);
      }
    }
    const g = new Geometry();
    g.setAttribute('position', floats(new Float32Array(P), 3));
    g.setAttribute('color', floats(new Float32Array(C), 3));
    g.setAttribute('uv', floats(new Float32Array(U), 2));
    g.setIndex(index);
    parts.push(creased(g, WALL_CREASE));
  }
  return mergeGeometries(parts);
}

/** the mist over the stair up as seen from above: how many layers, the first's height over the steps and how far apart
 *  (m), where along the stair it begins (x) and its strength there and at the passage's end */
const MIST_ABOVE = { layers: 3, low: 0.25, apart: 0.55, from: UP.from - 1.2, near: 0.05, far: 0.45 } as const;

/**
 * The mist the stair goes up into, as the eye over it sees it (Kenneth's 364: from above "all ahead of the hero is
 * solid black though he stands right there"; the veils across the passage go with the roof, and edge on they stood as
 * hard white strips, 362): layers lying over the steps, thicker up the stair to a glow at the passage's end, wisps by
 * noise, nothing at any edge.
 */
function mistAbove(): Geometry {
  const parts: Geometry[] = [];
  const long = MIST_ABOVE.from - CRACK_TO, half = CRACK.half + 0.1;
  for (let k = 0; k < MIST_ABOVE.layers; k++) {
    const g = shapes.plane(long, half * 2, 24, 8).rotateX(-Math.PI / 2);
    const pos = g.attributes.position, colour = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = MIST_ABOVE.from - long / 2 + pos.getX(i), z = WEST_Z + pos.getZ(i);
      const along = ease(MIST_ABOVE.from, CRACK_TO, x);
      const stepTop = TUNNEL.rise + UP_RISE * ease(UP.from, UP.from - UP_RUN, x);
      pos.setXYZ(i, x, stepTop + MIST_ABOVE.low + k * MIST_ABOVE.apart, z);
      const across = Math.max(0, 1 - (pos.getZ(i) / half) ** 2);
      const wisp = 0.55 + 0.45 * valueNoise3(x * 0.8, k * 3.1, z * 0.8, 455);
      const edge = ease(0, 0.15, along) * ease(0, 0.1, 1 - along);
      const k2 = (MIST_ABOVE.near + (MIST_ABOVE.far - MIST_ABOVE.near) * along ** 1.4) * across * wisp * edge
        * (1 - k * 0.22);
      colour.set([k2, k2, k2], i * 3);
    }
    g.setAttribute('color', floats(colour, 3));
    parts.push(g);
  }
  return mergeGeometries(parts);
}

/** Whether (x, z) is in the tunnel, past its mouth (the room holds the zoom close there). */
export const inTunnel = (x: number, z: number): boolean => z > TUNNEL.mouth + 0.3 && x > CRACK_TO - 1 && x < TUNNEL.half + 1;

/** the way's points, made once for the eye's test */
let eyeWay: WayPoint[] | null = null;

/**
 * Whether the eye at `p` is inside the tunnel's passage: within the arch at the way's point nearest, before the rock's
 * push (which only pushes out), from the mouth to its end in the mist, over its floor. Outside it, while he's in the
 * tunnel, the room shows the tunnel alone, all round it the dark (from Kenneth: "just remove this roof thing around,
 * it does not work. What should be around if if you can acombish it, is just darkness around it, no matter where you
 * look outside the tunnel"; the rock over it, 9 m out from its walls, and a black shroud past it, round 16, stood over
 * him from above as a striped dark shell and cut across him).
 */
export function eyeInTunnel(p: Vec3): boolean {
  const way = (eyeWay ??= wayPoints());
  let best = 0, bestD = Infinity;
  for (let i = 0; i < way.length; i++) {
    const d = (p.x - way[i].x) ** 2 + (p.z - way[i].z) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  }
  const w = way[best], dx = p.x - w.x, dz = p.z - w.z;
  const along = dx * w.tx + dz * w.tz, across = Math.abs(-dx * w.tz + dz * w.tx);
  if ((best === 0 && along < 0) || (best === way.length - 1 && along > 0)) return false;
  const [half, high] = archAt(w), base = roofBase(w.z, w.x), side = across / half;
  if (side >= 1) return false;
  const c = side ** (1 / 0.42), roof = base + high * Math.sqrt(1 - c * c) ** 0.62;
  return p.y < roof && p.y > base - 0.3;
}

/** What the tunnel gives the room. */
export interface Tunnel {
  /** its walls' foot, floor, steps and the stair up at its end, always drawn */
  group: Node;
  /** its roof, cut away as the eye looks down from over it */
  roof: Node;
  /** its walls' upper part: kept from above, where the houses' rule opens it, cut with the roof without the rule */
  upper: Node;
  /** what the eye over it sees in their place, shown alone as they're cut away: the caps over its walls' cut tops and
   *  the mist lying over the stair up */
  caps: Node;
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
  const { low, upper, high, tops } = arches(way);
  const upperNode = new Node();
  upperNode.name = 'tunnel walls high';
  room.add(upperNode);
  const upperWalls = new Mesh(upper, M.rock);
  upperWalls.receiveShadow = true;
  upperWalls.name = 'tunnel walls high';
  upperNode.add(upperWalls);
  const down = steps(rng), up = upStair(rng);
  const walls = new Mesh(mergeGeometries([low, wallFoot(way, rng)]), M.rock);
  walls.receiveShadow = true;
  walls.name = 'tunnel walls';
  group.add(walls);
  // (the ragged end with the roof: whole, it stood up out of the cut as a thin sheet either side of the stair up, 364)
  const roof = new Mesh(mergeGeometries([high, crackEnd(way)]), M.rock);
  roof.receiveShadow = true;
  roof.name = 'tunnel roof';
  roofNode.add(roof);
  const floor = new Mesh(rockFloor(way), M.stone);
  floor.receiveShadow = true;
  floor.name = 'tunnel floor';
  group.add(floor);
  const stairs = new Mesh(down.geometry, M.stone);
  // (the tunnel's stone casts no shadow: the two lights that cast, the shaft's and the stone's, never reach into it,
  // and cast, its steps and the rockfall that once ended it were half of the chamber's casters' triangles, round 7)
  stairs.receiveShadow = true;
  stairs.name = 'tunnel steps';
  group.add(stairs);
  const old = new Mesh(up.geometry, M.stone);
  // (on the group, which keeps what's laid as its meshes merge within it: `lab masonry` reads it)
  group.userData.masonry = [...up.walls, ...down.walls];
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
  // (what the eye over it sees in their place: never merged, shown and hidden as the roof is cut)
  const capNode = new Node();
  capNode.name = 'tunnel caps';
  room.add(capNode);
  const capped = new Mesh(caps(way, tops), M.rock);
  capped.receiveShadow = true;
  capped.name = 'tunnel caps';
  const lying = new Mesh(mistAbove(), veils.material);
  lying.name = 'tunnel mist from above';
  lying.userData.noBake = true;
  capNode.add(capped, lying);
  // (the lantern at the bend, hung from a bracket in its outer wall, facing the bend's middle)
  const lamp = lantern();
  const { radius: wallR, y: hy } = LAMP, wx = lampX, wz = lampZ;
  const holder = new Node();
  holder.position.set(wx, hy, wz);
  holder.rotation.y = Math.atan2(BEND.x - wx, BEND.z - wz);
  group.add(holder);
  holder.add(new Mesh(bracket(0.42), M.iron));
  const hung = new Node();
  hung.position.set(0, -0.03, 0.41);
  holder.add(hung);
  hung.add(new Mesh(lamp.iron, M.iron), new Mesh(lamp.panes, M.panes));
  // Cast the light into the passage. Centring the point source in the glass blew out the rock behind it.
  const lanternAt = new Vec3(wx + (BEND.x - wx) / wallR * 0.79, hy - 0.4, wz + (BEND.z - wz) / wallR * 0.79);
  return { group, roof: roofNode, upper: upperNode, caps: capNode, bounds: tunnelBounds(), lanternAt, top: TUNNEL.rise + ARCH.high + 0.8 };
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
  // (its roof, a band at a time, under the roof as drawn; over the stair up a piece a tread, rising with it as its
  // roof does, now that he climbs it)
  for (let z = TUNNEL.mouth - 0.2; z < TUNNEL.north[1] + 0.5; z += 0.5) {
    box(UP.from + 0.4, z, 3, z + 0.5, roofBase(z) + TUNNEL.high - 0.25, 12);
    for (let x = UP.from + 0.4; x > -11; x -= UP.tread) {
      box(x - UP.tread, z, x, z + 0.5, Math.min(roofBase(z, x), roofBase(z, x - UP.tread)) + TUNNEL.high - 0.25, 12);
    }
  }
  return node;
}
