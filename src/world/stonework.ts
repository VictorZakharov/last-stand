// A stone wall as a mason lays it (from Kenneth, of the Ember & Oak's first walls, a paving's odd-shaped flags stood on
// edge: "wall material is not natural, that wall would fall off irl due to mass"): squared stones on level beds, every
// joint over the middle of a stone and never over another joint, the biggest at the foot, dressed quoins tying the
// corners, and one long stone over each opening. Each stone is cut out of the wall in relief, its arrises worn round
// into the mortar behind it; a wall's stones are one geometry, coloured in their vertices (`Blocks.mesh`).
import { Attribute, Color, Geometry, Vec3 } from '../engine/api/index.ts';
import type { Material, Mesh } from '../engine/api/index.ts';
import { mulberry } from '../util';
import type { Blocks } from './houseKit';

/** A wall's face to lay: its foot's left corner as it's looked at, the way along it, and how long it is (m). */
export interface StoneFace { corner: Vec3; along: Vec3; long: number }
/** A part of a face left open, or bridged by one stone: from `x0` to `x1` along it, `y0` to `y1` up from its foot. */
export interface Opening { x0: number; x1: number; y0: number; y1: number }
/** How a face is laid: its courses' heights from the foot, a stone's least and greatest length, where each course
 *  starts and stops short of the face's ends (its quoins), what's open in it, and how far its foot is splashed (m up). */
export interface Laying {
  courses: readonly number[]; least: number; most: number;
  ends?(course: number): [number, number];
  openings?: readonly Opening[];
  splash?: number;
  /** the stones' colours, the buff quarry's (`BUFF`) if none are given */
  tones?: readonly number[];
}

/** the mortar behind the stones: how far in from their faces it stands, and its colour */
export const MORTAR = { deep: 0.035, tone: 0x7d705f };
/** a quoin's colour, paler than the wall's */
export const QUOIN = 0xb9ab93;
/** the stones' colours: one quarry's, buff to grey, a browner one now and then */
export const BUFF = [0xa3947b, 0x958a7a, 0xb0a086, 0x8b8377, 0x9c8d74, 0xa69d8f, 0x967a5e];
/** half a joint, a worn arris's width, and how far a stone may stand proud (m) */
const JOINT = 0.007, ARRIS = 0.024, PROUD = 0.014;
/** how near a joint may come to one in the course under it (m) */
const BOND = 0.1;
/** how much darker a stone's edge is, down in the joint */
const EDGE = 0.55;
/** a course this high and a stone this long may be two thin ones instead (m), and how often */
const SPLIT = { high: 0.28, long: 0.4, share: 0.22 };

/** `[from, to]` less every opening the course from `y0` to `y1` meets. */
function clear(from: number, to: number, y0: number, y1: number, openings: readonly Opening[]): [number, number][] {
  let runs: [number, number][] = [[from, to]];
  for (const o of openings) {
    if (o.y1 <= y0 + 0.02 || o.y0 >= y1 - 0.02) continue;
    runs = runs.flatMap(([a, c]): [number, number][] => [[a, Math.min(c, o.x0)], [Math.max(a, o.x1), c]]);
    runs = runs.filter(([a, c]) => c - a > 0.06);
  }
  return runs;
}

/** The joints of a run from `a` to `c`, each clear of the joints `under` it. */
function jointsOf(a: number, c: number, how: Laying, under: readonly number[], rng: () => number): number[] {
  const joints = [a];
  let at = a;
  while (c - at > how.most) {
    let next = at + how.least + rng() * (how.most - how.least);
    const near = under.find((joint) => Math.abs(joint - next) < BOND);
    if (near !== undefined) next = near - at - BOND > how.least ? near - BOND : near + BOND;
    // (never a sliver left for the last)
    if (c - next < how.least) next = at + (c - at) / 2;
    joints.push(next);
    at = next;
  }
  joints.push(c);
  return joints;
}

/** `face`'s stones as one geometry. */
export function layStones(face: StoneFace, how: Laying, seed: number): Geometry {
  const tones = how.tones ?? BUFF, rng = mulberry(seed), up = new Vec3(0, 1, 0), out = new Vec3().crossVectors(face.along, up);
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], colours: number[] = [];
  const p = new Vec3(), n = new Vec3(), tone = new Color();

  const stone = (x0: number, x1: number, y0: number, y1: number): void => {
    tone.set(tones[Math.floor(rng() * tones.length)]).multiplyScalar(0.88 + rng() * 0.24);
    if (how.splash) tone.multiplyScalar(1 - 0.35 * Math.max(0, 1 - (y0 + y1) / 2 / how.splash));
    const ou = rng(), ov = rng(), arris = Math.min(ARRIS, (y1 - y0) * 0.2);
    const worn = (): number => JOINT + rng() * 0.008;
    // (its corners round from the lower left: the way out of the stone, its place in the joint, its place on the face)
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
      const x = (sx < 0 ? x0 : x1) - sx * worn(), y = (sy < 0 ? y0 : y1) - sy * worn();
      const bite = arris * (0.8 + rng() * 0.7);
      return { sx, sy, x, y, inX: x - sx * bite, inY: y - sy * bite, lift: rng() * PROUD };
    });
    type Corner = typeof corners[number];
    const point = (c: Corner, inner: boolean): void => {
      const x = inner ? c.inX : c.x, y = inner ? c.inY : c.y, lean = inner ? 0.22 : 0.9, shade = inner ? 1 : EDGE;
      p.copy(face.corner).addScaledVector(face.along, x).addScaledVector(up, y).addScaledVector(out, inner ? c.lift : -MORTAR.deep);
      n.copy(out).addScaledVector(face.along, c.sx * lean).addScaledVector(up, c.sy * lean).normalize();
      positions.push(p.x, p.y, p.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(x * 0.9 + ou, y * 0.9 + ov);
      colours.push(tone.r * shade, tone.g * shade, tone.b * shade);
    };
    for (const k of [0, 1, 2, 0, 2, 3]) point(corners[k], true);
    for (let k = 0; k < 4; k++) {
      const a = corners[k], c = corners[(k + 1) % 4];
      for (const [corner, inner] of [[a, false], [c, false], [c, true], [a, false], [c, true], [a, true]] as [Corner, boolean][]) point(corner, inner);
    }
  };

  let y = 0, under: number[] = [];
  how.courses.forEach((high, course) => {
    const [short, stop] = how.ends?.(course) ?? [0, 0], laid: number[] = [];
    for (const [a, c] of clear(short, face.long - stop, y, y + high, how.openings ?? [])) {
      const joints = jointsOf(a, c, how, under, rng);
      laid.push(...joints);
      for (let k = 0; k + 1 < joints.length; k++) {
        const x0 = joints[k], x1 = joints[k + 1], split = high > SPLIT.high && x1 - x0 > SPLIT.long && rng() < SPLIT.share;
        const mid = y + high * (split ? 0.42 + rng() * 0.16 : 1);
        stone(x0, x1, y, mid);
        if (split) stone(x0, x1, mid, y + high);
      }
    }
    under = laid;
    y += high;
  });
  // (the long stone over each opening: laid where its course was left open for it)
  for (const lintel of (how.openings ?? []).filter((o) => o.y1 - o.y0 < 0.4)) stone(lintel.x0, lintel.x1, lintel.y0, lintel.y1);

  const g = new Geometry();
  g.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  g.setAttribute('normal', new Attribute(new Float32Array(normals), 3));
  g.setAttribute('uv', new Attribute(new Float32Array(uvs), 2));
  g.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  return g;
}

/** a quoin's long side and its short one (m): laid turn about up a corner, so each course ties both walls */
const TIE = { long: 0.44, short: 0.27 };
/** how far a quoin stands out of the wall it ties (m) */
const STANDS = 0.02;

/** A stone block `w` by `d` in plan standing on `y`, its middle at (x, z): how it's laid, and the sides that show. */
export interface Block {
  w: number; d: number; x: number; y: number; z: number;
  courses: readonly number[]; least: number; most: number;
  sides: readonly Side[];
  /** quoins up the corners between two sides that show, and their size beside a house's own */
  quoins?: number;
  openings?: Partial<Record<Side, readonly Opening[]>>;
  splash?: number;
  /** its stones' colours and its quoins', the buff quarry's if none are given */
  tones?: readonly number[];
  quoin?: number;
}
export type Side = 'front' | 'back' | 'left' | 'right';

/** `block` laid in `material`: its mortar's core, which is returned (what bodies meet, and what casts), and its stones. */
export function layBlock(b: Blocks, block: Block, material: Material, seed: number): Mesh {
  const { w, d, x, y, z, courses, sides } = block, high = courses.reduce((sum, c) => sum + c, 0);
  const shows = (side: Side): number => (sides.includes(side) ? MORTAR.deep : 0);
  const west = x - w / 2 + shows('left'), east = x + w / 2 - shows('right');
  const south = z + d / 2 - shows('front'), north = z - d / 2 + shows('back');
  const core = b.box(east - west, high, south - north, (east + west) / 2, y, (south + north) / 2, material, MORTAR.tone);
  const size = block.quoins ?? 0;
  /** how long the quoin of course `k` is along a side: turn about on the two walls it ties */
  const tie = (k: number, across: boolean): number => ((k % 2 === 1) === across ? TIE.long : TIE.short) * size;
  const faces: Record<Side, { face: StoneFace; from: Side; to: Side; across: boolean }> = {
    front: { face: { corner: new Vec3(x - w / 2, y, z + d / 2), along: new Vec3(1, 0, 0), long: w }, from: 'left', to: 'right', across: true },
    back: { face: { corner: new Vec3(x + w / 2, y, z - d / 2), along: new Vec3(-1, 0, 0), long: w }, from: 'right', to: 'left', across: true },
    right: { face: { corner: new Vec3(x + w / 2, y, z + d / 2), along: new Vec3(0, 0, -1), long: d }, from: 'front', to: 'back', across: false },
    left: { face: { corner: new Vec3(x - w / 2, y, z - d / 2), along: new Vec3(0, 0, 1), long: d }, from: 'back', to: 'front', across: false },
  };
  sides.forEach((side, k) => {
    const { face, from, to, across } = faces[side];
    const ends = (course: number): [number, number] => {
      const quoin = size ? tie(course, across) - STANDS : 0;
      return [sides.includes(from) ? quoin : 0, sides.includes(to) ? quoin : 0];
    };
    const stones = layStones(face, { courses, least: block.least, most: block.most, ends, openings: block.openings?.[side], splash: block.splash, tones: block.tones }, seed + k);
    b.mesh(stones, material).castShadow = false;
  });
  if (!size) return core;
  for (const [sx, end] of [[-1, 'left'], [1, 'right']] as [number, Side][]) for (const [sz, face] of [[-1, 'back'], [1, 'front']] as [number, Side][]) {
    if (!sides.includes(end) || !sides.includes(face)) continue;
    let foot = y;
    courses.forEach((course, k) => {
      const long = tie(k, true), deep = tie(k, false), splashed = block.splash ? Math.max(0, 1 - (foot - y) / block.splash) : 0;
      const tone = new Color(block.quoin ?? QUOIN).multiplyScalar((0.92 + ((k * 7 + sx * 3 + sz) % 5 + 5) % 5 * 0.035) * (1 - 0.35 * splashed)).getHex();
      b.trim(long, course - JOINT * 2, deep, x + sx * (w / 2 + STANDS - long / 2), foot + JOINT, z + sz * (d / 2 + STANDS - deep / 2), material, tone);
      foot += course;
    });
  }
  return core;
}
