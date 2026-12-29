// Dressed stone cut to a moulding, block by block (from Kenneth's play of the library, #1795, #1796: "Need better
// quality too"; its frames were flat boxes laid over one another): a moulding's section carried along a jamb, an arch
// or a course, each block its own tone and its own piece of the stone, a joint between it and the next. The stones of
// an arch are cut on its radii and its last two meet upright at the point, so none lies in another and the point has
// no notch. A wall of coursed blocks is laid round its openings by `courses`. The library's windows and rose and the whole
// of its tower are cut by it.
import { floats, Geometry, LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import { limestone, pbrMaterialMaps } from '../core/textures';
import { mulberry } from '../util';
import type { Mats } from './rooms';

/** A section's points in turn: how far out from the opening's edge (or up a course), and how far out from the wall's
 *  face (m). */
export type Section = readonly (readonly [number, number])[];
type Point = [number, number, number];
/** Where along its run a section stands: its point `d` out from the edge and `z` off the wall's face, in the frame it's
 *  laid in. */
export type Station = (d: number, z: number) => Point;
/** An arch over an opening `half` wide each way, its sides' tops at `spring`: struck from the other side's foot at 2
 *  (the pointed windows'), from its middle at 1 (a round one). */
export interface Arch { half: number; spring: number; lean: number }

/** the joint between two blocks (m), and how far a block stands off its neighbours either way */
const JOINT = 0.005, UNEVEN = 0.0025;
/** how many of the stone's tiles a metre holds (few enough that one block holds a third of a tile: at two thirds every
 *  block showed the one crack), and the share of its tone a face in a joint has, as its mortar (lit as the stone, the
 *  joints were bright lines) */
const TILES = 0.95, MORTAR = 0.3;
/** how near two faces of a block turn to each other to be one worked curve, a drum's or an arch's (cos): lit as flat
 *  faces, a post's twenty sides each showed */
const CURVED = Math.cos(0.42);
/** how far a block's tone is from the next's: a moulding's, and a wall's, darker than what frames its openings */
export const DRESSED = [0.86, 1.04] as const, WALLING = [0.5, 0.74] as const;

/** How high an arch's point stands over its sides' tops (m). */
export const archRise = ({ half, lean }: Arch): number => half * Math.sqrt(2 * lean - 1);
/** The turn its curve ends at (rad, from level at its side's top). */
const archEnd = ({ lean }: Arch): number => Math.acos((lean - 1) / lean);

/** The right half of an arch's edge, from its side's top to its point. */
export function archEdge(arch: Arch, steps: number): [number, number][] {
  const { half, spring, lean } = arch, reach = half * lean, end = archEnd(arch);
  return Array.from({ length: steps + 1 }, (_, k): [number, number] => {
    const turn = (k / steps) * end;
    return [k === steps ? 0 : Math.cos(turn) * reach - (reach - half), spring + Math.sin(turn) * reach];
  });
}

const stoneOf = new WeakMap<Mats, LitMaterial>();
/** The room's dressed stone: the village's own limestone (its maps are the village's, held once), each block's tone in
 *  its vertices. */
export function dressedStone(M: Mats, colour = 0xb5a994): LitMaterial {
  let stone = stoneOf.get(M);
  if (!stone) {
    stone = new LitMaterial({ ...pbrMaterialMaps(limestone(11), 1, 0.5), color: colour, vertexColors: true, name: 'dressed stone' });
    stoneOf.set(M, stone);
  }
  return stone;
}

/** a wall's blocks: how far they stand out of its mortar, their chamfer and the joint between two (m) */
const FACING = { proud: 0.016, chamfer: 0.012, gap: 0.006 };
/** An opening in a wall: its middle, its foot (its blocks' own, a hand under its sill) and its arch. */
export interface WallHole { x: number; low: number; arch: Arch }
/** how far under an opening's dressed stones a wall's blocks run (m) */
const UNDER_STONES = 0.08;
/** Half the width a wall's blocks leave open for `hole` at height `y` (m). */
function openAt({ arch: { half, spring, lean } }: WallHole, y: number): number {
  const reach = half * lean, up = Math.max(0, y - spring);
  return up >= reach ? 0 : Math.max(0, Math.sqrt(reach * reach - up * up) - (reach - half) + UNDER_STONES);
}

/** `geometry` given one tone of the dressed stone all over, as the wall behind a face of blocks has its mortar's. */
export function mortared(geometry: Geometry, tone = MORTAR * 0.7): Geometry {
  return geometry.setAttribute('color', floats(new Array<number>(geometry.attributes.position.count * 3).fill(tone), 3));
}

/** Blocks cut one by one and laid as one mesh. */
export class Mason {
  private readonly at: number[] = [];
  /** each face's place on the stone's picture */
  private readonly spots: number[] = [];
  private readonly tones: number[] = [];
  private readonly rng: () => number;
  /** the axis of each face cut round one (`drums`), by the face's number */
  private readonly about = new Map<number, { x: number; z: number; tiles: number }>();
  /** `joint`: the share of its tone the end of a block has, in its joint */
  constructor(seed: number, private readonly range: readonly [number, number] = DRESSED, private readonly joint = MORTAR) { this.rng = mulberry(seed); }

  /** One block: `section` carried through `stations`, its two ends closed, `ends` their share of its tone (a joint's
   *  unless said); `closed`: the section goes all round (its back seen, or a shaft), else its back lies in the wall. */
  block(section: Section, stations: readonly Station[], closed = false, ends: readonly [number, number] = [this.joint, this.joint]): void {
    const rng = this.rng, off = (rng() - 0.5) * 2 * UNEVEN;
    const [u, v] = [rng() * 7, rng() * 7], tone = this.tone();
    // (only what stands out from a wall is uneven: a point at or behind its face stays where it's cut, and a block cut
    // all round, a post's drum, is true: with one side of each pushed in, the stair's post showed its core, #1795)
    const rows = stations.map((station) => section.map(([d, z]) => station(d, z > 0.02 && !closed ? z + off : z)));
    const middle: Point = [0, 0, 0];
    for (const row of rows) for (const p of row) for (let k = 0; k < 3; k++) middle[k] += p[k] / (rows.length * section.length);
    const put = (a: Point, b: Point, c: Point, share = 1): void => this.face(a, b, c, middle, [u, v], tone * share);
    for (let s = 1; s < rows.length; s++) {
      const [from, to] = [rows[s - 1], rows[s]];
      for (let k = 0; k < section.length - (closed ? 0 : 1); k++) {
        const next = (k + 1) % section.length;
        put(from[k], from[next], to[next]);
        put(from[k], to[next], to[k]);
      }
    }
    [rows[0], rows[rows.length - 1]].forEach((row, e) => { for (let k = 2; k < row.length; k++) put(row[0], row[k - 1], row[k], ends[e]); });
  }

  /** A round post about (x, z) from `y0` to `y1`, in drums some `long` high: the stone's picture laid round each, whole
   *  tiles of it (from the side a face looks to, its cracks and its tone broke off along an upright line). */
  drums(x: number, z: number, radius: number, y0: number, y1: number, long: number, sides: number): void {
    const round: Section = Array.from({ length: sides }, (_, k) => [Math.cos((k / sides) * Math.PI * 2) * radius, Math.sin((k / sides) * Math.PI * 2) * radius]);
    const first = this.at.length / 9, axis = { x, z, tiles: Math.max(1, Math.round(Math.PI * 2 * radius * TILES)) };
    this.run(round, y0, y1, long, (y) => (dx, dz) => [x + dx, y, z + dz], true);
    for (let k = first; k < this.at.length / 9; k++) this.about.set(k, axis);
  }

  /** A block with level faces from `y0` to `y1`, `outline` its corners seen from above (x, z). */
  solid(outline: readonly (readonly [number, number])[], y0: number, y1: number): void {
    this.block(outline, [(x, z) => [x, y0, z], (x, z) => [x, y1, z]], true, [1, 1]);
  }

  /** One block of a wall's face, standing `proud` of the face at `z` towards `way` (1 or -1), its edges chamfered:
   *  between `left` and `right`, each the x of its edge at its foot and at its head, from `y0` to `y1`. An edge at the
   *  wall's end is mitred by `mitre` (m along a metre out), its face run on to meet its neighbour's round the corner. */
  private facing(left: readonly [number, number], right: readonly [number, number], y0: number, y1: number,
    z: number, way: number, ends: readonly [boolean, boolean], mitre: number): void {
    const { proud, chamfer } = FACING, rng = this.rng, [u, v] = [rng() * 7, rng() * 7], tone = this.tone(), out = z + way * proud;
    const back: Point[] = [[left[0], y0, z], [right[0], y0, z], [right[1], y1, z], [left[1], y1, z]];
    const inset = (end: boolean): number => (end ? -mitre * proud : chamfer);
    const [l, r] = [inset(ends[0]), inset(ends[1])];
    const front: Point[] = [[left[0] + l, y0 + chamfer, out], [right[0] - r, y0 + chamfer, out], [right[1] - r, y1 - chamfer, out], [left[1] + l, y1 - chamfer, out]];
    const middle: Point = [(left[0] + right[0]) / 2, (y0 + y1) / 2, z - way];
    const put = (a: Point, b: Point, c: Point, share: number): void => this.face(a, b, c, middle, [u, v], tone * share);
    put(front[0], front[1], front[2], 1);
    put(front[0], front[2], front[3], 1);
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      // (an end mitred to its neighbour's lies in their joint: lit, its corners were pale shards in the wall's corner)
      const share = (k === 1 && ends[1]) || (k === 3 && ends[0]) ? MORTAR * 0.7 : 0.8;
      put(back[k], back[next], front[next], share);
      put(back[k], front[next], front[k], share);
    }
  }

  /** The face at `z` of a wall from `-half` to `half` laid in blocks that look out towards `way`, in `rows` (each its foot
   *  and its head), round its `hole`: up to a hand under its dressed stones, which cover how they're cut. `mitre`: how
   *  far the wall's ends run out a metre it stands out, where it meets the next round a corner. */
  courses(half: number, rows: readonly (readonly [number, number])[], z: number, way: number, mitre: number, hole?: WallHole): void {
    const rng = this.rng, gap = FACING.gap / 2;
    const lay = (from: readonly [number, number], to: readonly [number, number], y0: number, y1: number): void => {
      const long = Math.min(to[0] - from[0], to[1] - from[1]);
      if (Math.max(to[0] - from[0], to[1] - from[1]) < 0.05) return;
      // (blocks of 0.4 to 0.75 m, none left shorter than half a one at the run's end)
      const joints: number[] = [];
      for (let x = 0.2 + rng() * 0.5; x < long - 0.22; x += 0.42 + rng() * 0.34) joints.push(x);
      const cuts = [0, ...joints, 1];
      for (let k = 1; k < cuts.length; k++) {
        const [first, last] = [k === 1, k === cuts.length - 1], on = from[0] === from[1] ? from[0] : to[0] - long;
        const left: [number, number] = first ? [from[0] + (from[0] <= -half ? 0 : gap), from[1] + (from[0] <= -half ? 0 : gap)] : [on + cuts[k - 1] + gap, on + cuts[k - 1] + gap];
        const right: [number, number] = last ? [to[0] - (to[0] >= half ? 0 : gap), to[1] - (to[0] >= half ? 0 : gap)] : [on + cuts[k] - gap, on + cuts[k] - gap];
        this.facing(left, right, y0 + gap, y1 - gap, z, way, [first && from[0] <= -half, last && to[0] >= half], mitre);
      }
    };
    for (const [y0, y1] of rows) {
      const wide = hole ? [openAt(hole, y0), openAt(hole, y1)] : [];
      if (!hole || y1 <= hole.low + 1e-3 || y0 >= hole.arch.spring + archRise(hole.arch)) {
        lay([-half, -half], [half, half], y0, y1);
        continue;
      }
      const under = hole.low > y0 + 1e-3, [a, b] = under ? [openAt(hole, hole.low), openAt(hole, hole.low)] : wide;
      lay([-half, -half], [hole.x - a, hole.x - b], y0, y1);
      lay([hole.x + a, hole.x + b], [half, half], y0, y1);
      // (under its sill, the row's own block)
      if (under) lay([hole.x - a, hole.x - a], [hole.x + a, hole.x + a], y0, hole.low);
    }
  }

  /** A ring of `stones` lying round (x, z), its section's points how far out from `radius` and how high. */
  ring(section: Section, x: number, z: number, radius: number, stones: number): void {
    const each = (Math.PI * 2) / stones, gap = JOINT / 2 / radius, bends = 4;
    const at = (turn: number): Station => (d, y) => [x + Math.cos(turn) * (radius + d), y, z + Math.sin(turn) * (radius + d)];
    for (let k = 0; k < stones; k++) {
      this.block(section, Array.from({ length: bends + 1 }, (_, i) => at(k * each + gap + ((each - gap * 2) * i) / bends)));
    }
  }

  /** A run of blocks from `from` to `to` (m along it) of about `long` each, `station(t)` the run's at `t`; `last`: the
   *  share of its tone its last block's end has (1 where it's seen). */
  run(section: Section, from: number, to: number, long: number, station: (t: number) => Station, closed = false, last = 1): void {
    const count = Math.max(1, Math.round((to - from) / long)), each = (to - from) / count;
    for (let k = 0; k < count; k++) {
      const [a, b] = [from + k * each + (k ? JOINT / 2 : 0), from + (k + 1) * each - (k < count - 1 ? JOINT / 2 : 0)];
      this.block(section, [station(a), station(b)], closed, [k ? this.joint : 1, k < count - 1 ? this.joint : last]);
    }
  }

  /** The stones round an opening from `foot` up its two sides and over its arch, `x` its middle: `courses` up each
   *  side, `stones` in each half of its arch, each struck through `steps` points of its curve. */
  surround(section: Section, x: number, foot: number, arch: Arch, courses: number, stones: number, steps: number, closed = false): void {
    const { half, spring, lean } = arch, reach = half * lean, back = reach - half, end = archEnd(arch);
    for (const s of [-1, 1]) {
      this.run(section, foot, spring - JOINT / 2, (spring - foot) / courses, (y) => (d, z) => [x + s * (half + d), y, z], closed, this.joint);
      const round = (turn: number): Station => (d, z) => [x + s * (Math.cos(turn) * (reach + d) - back), spring + Math.sin(turn) * (reach + d), z];
      // (its last stone cut upright through the point, where it meets its twin)
      const point: Station = (d, z) => [x + s * JOINT / 2, spring + Math.sqrt((reach + d) ** 2 - back ** 2), z];
      const gap = JOINT / 2 / reach;
      for (let k = 0; k < stones; k++) {
        const [a, b] = [(k / stones) * end + gap, ((k + 1) / stones) * end - gap];
        const last = k === stones - 1;
        const along = Array.from({ length: last ? steps : steps + 1 }, (_, i) => round(a + ((b - a) * i) / steps));
        this.block(section, last ? [...along, point] : along, closed);
      }
    }
  }

  /** What lies behind the stones of a `surround`, in one piece: `section` a hair within theirs, no joint in it. With none,
   *  the light of the room past a doorway shone out of its joints. */
  backing(section: Section, x: number, foot: number, arch: Arch, steps: number): void {
    const { half, spring, lean } = arch, reach = half * lean, back = reach - half, end = archEnd(arch);
    for (const s of [-1, 1]) {
      const curve = Array.from({ length: steps }, (_, k): Station => (d, z) => {
        const turn = (k / steps) * end;
        return [x + s * (Math.cos(turn) * (reach + d) - back), spring + Math.sin(turn) * (reach + d), z];
      });
      const all: Station[] = [(d, z) => [x + s * (half + d), foot, z], ...curve, (d, z) => [x, spring + Math.sqrt((reach + d) ** 2 - back ** 2), z]];
      // (a span at a time: turned out from the middle of the whole half of an arch, its reveal looked into the stone)
      for (let k = 1; k < all.length; k++) this.block(section, [all[k - 1], all[k]]);
    }
  }

  /** What was cut, laid in `into` as one mesh. */
  lay(into: Node, material: LitMaterial): Mesh {
    const geometry = new Geometry();
    const normals: number[] = [], uvs: number[] = [];
    const { at, spots, about } = this;
    /** the faces that meet at each point, and which way each looks */
    const meet = new Map<string, number[][]>(), key = (i: number): string => `${at[i]},${at[i + 1]},${at[i + 2]}`;
    const looks: number[][] = [];
    for (let i = 0; i < at.length; i += 9) {
      const e = [at[i + 3] - at[i], at[i + 4] - at[i + 1], at[i + 5] - at[i + 2]];
      const f = [at[i + 6] - at[i], at[i + 7] - at[i + 1], at[i + 8] - at[i + 2]];
      const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const long = Math.hypot(n[0], n[1], n[2]) || 1, look = n.map((c) => c / long);
      looks.push(look);
      for (let k = 0; k < 3; k++) {
        const met = meet.get(key(i + k * 3));
        if (met) met.push(look);
        else meet.set(key(i + k * 3), [look]);
      }
    }
    for (let i = 0; i < at.length; i += 9) {
      const look = looks[i / 9], [nx, ny, nz] = look.map(Math.abs), axis = ny < 0.5 ? about.get(i / 9) : undefined;
      const faces = axis && Math.atan2(at[i + 2] + at[i + 5] + at[i + 8] - axis.z * 3, at[i] + at[i + 3] + at[i + 6] - axis.x * 3);
      for (let k = 0; k < 3; k++) {
        const sum = [0, 0, 0];
        for (const other of meet.get(key(i + k * 3)) ?? []) {
          if (other[0] * look[0] + other[1] * look[1] + other[2] * look[2] > CURVED) other.forEach((c, j) => { sum[j] += c; });
        }
        const whole = Math.hypot(sum[0], sum[1], sum[2]) || 1;
        normals.push(sum[0] / whole, sum[1] / whole, sum[2] / whole);
        const [x, y, z] = [at[i + k * 3], at[i + k * 3 + 1], at[i + k * 3 + 2]];
        if (axis && faces !== undefined) {
          // (round the axis from the face's own middle, so no face runs back round the post)
          const turn = Math.atan2(z - axis.z, x - axis.x) - faces, near = faces + turn - Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
          uvs.push((near / (Math.PI * 2)) * axis.tiles + spots[(i / 9) * 2], y * TILES + spots[(i / 9) * 2 + 1]);
          continue;
        }
        const [u, v] = ny >= nx && ny >= nz ? [x, z] : nx >= nz ? [z, y] : [x, y];
        uvs.push(u * TILES + spots[(i / 9) * 2], v * TILES + spots[(i / 9) * 2 + 1]);
      }
    }
    geometry.setAttribute('position', floats(at, 3));
    geometry.setAttribute('normal', floats(normals, 3));
    geometry.setAttribute('uv', floats(uvs, 2));
    geometry.setAttribute('color', floats(this.tones, 3));
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    into.add(mesh);
    return mesh;
  }

  /** The next block's tone. */
  private tone(): number { return this.range[0] + this.rng() * (this.range[1] - this.range[0]); }

  /** A face of a block, turned out from its `middle`; none of no size. */
  private face(a: Point, b: Point, c: Point, middle: Point, spot: [number, number], tone: number): void {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) return;
    let out = 0;
    for (let k = 0; k < 3; k++) out += n[k] * ((a[k] + b[k] + c[k]) / 3 - middle[k]);
    this.at.push(...a, ...(out < 0 ? c : b), ...(out < 0 ? b : c));
    this.spots.push(...spot);
    for (let k = 0; k < 3; k++) this.tones.push(tone, tone, tone);
  }
}
