// Wood as roots grow it: a body of cords, each swept along its own way as strands twisted round one another, the grain
// of its map running along it wherever it goes, and dark where it lies against its neighbours. A net of the same body
// (form/bodyForm.ts) reads its maps by the world's axes, so its grain runs across a limb as often as along it, and
// melts the cords into one lump; a cord keeps its edge, and costs no grid.
import { Attribute, Geometry, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { clamp } from '../../../util.ts';
import type { Shape } from '../sdf';
import type { Tone } from './bodyForm';
import { smooth } from './cloth';
import { smoothed, strand } from './strand';

export interface Cord {
  /** its middle line (m) and how thick it is at each point */
  points: Vec3Tuple[];
  radii: number[];
  tone: Tone;
  /** the strands it's twisted of, how deep the furrow between two goes (a share of its radius), and its turns a metre */
  strands?: number;
  depth?: number;
  twist?: number;
  /** its rings between two of its points, and its sides to each strand */
  rings?: number;
  sides?: number;
  /** its start closed with a cap, for one whose start is seen */
  capped?: boolean;
}

/** The joints that move a point, each with its share. */
export type Weigh = (x: number, y: number, z: number) => [bone: number, share: number][];

export interface CordLook {
  weigh?: Weigh;
  /** solids the cords lie against besides one another: dark by them, and nothing of a cord drawn inside them */
  beside?: Shape[];
  /** the metres a tile of the map covers */
  tile?: number;
  /** how far off its neighbours a cord is still in their shade (m), and how dark it gets */
  shade?: number;
  dark?: number;
  /** a point's own colour: `tone` changed in place, `crease` how deep in the shade it is (0 to 1), `up` its normal's y */
  tint?: (at: Vec3, tone: Vec3, crease: number, up: number) => void;
}

/** a cord as a sheet of rings, before what lies on it is known */
interface Sheet {
  cord: Cord;
  shape: Shape;
  around: number;
  rings: number;
  at: Vec3[];
  out: Vec3[];
  /** how proud of the furrows each point stands (0 to 1) */
  proud: Float32Array;
  /** the length along it at each ring, and its mean radius (m) */
  along: Float32Array;
  mean: number;
}

/** what a cord is made of, where it doesn't say */
const PLAIN = { strands: 4, depth: 0.22, twist: 0.5, rings: 3, sides: 4 };

/** A cord's middle line, its thickness and its own two axes at each ring, turned as little as they can be along it. */
function lineOf({ points, radii, rings = PLAIN.rings }: Cord) {
  const line = smoothed(points, rings).map((at) => new Vec3(...at));
  const thick = smoothed(radii.map((r): Vec3Tuple => [r, 0, 0]), rings).map(([r]) => Math.max(0.001, r));
  const across = new Vec3();
  const frames = line.map((at, i) => {
    const way = line[Math.min(line.length - 1, i + 1)].clone().sub(line[Math.max(0, i - 1)]).normalize();
    if (i === 0) across.set(Math.abs(way.x) < 0.8 ? 1 : 0, 0, Math.abs(way.x) < 0.8 ? 0 : 1);
    across.addScaledVector(way, -across.dot(way)).normalize();
    return { at, way, across: across.clone(), up: new Vec3().crossVectors(way, across) };
  });
  return { line, thick, frames };
}

function sheetOf(cord: Cord): Sheet {
  const { strands = PLAIN.strands, depth = PLAIN.depth, twist = PLAIN.twist, sides = PLAIN.sides } = cord;
  const { line, thick, frames } = lineOf(cord);
  const around = Math.max(5, strands * sides);
  const rings = line.length;
  const along = new Float32Array(rings);
  for (let i = 1; i < rings; i++) along[i] = along[i - 1] + line[i].distanceTo(line[i - 1]);
  const at: Vec3[] = [];
  const proud = new Float32Array(rings * around);
  for (let i = 0; i < rings; i++) {
    const { at: middle, across, up } = frames[i];
    for (let k = 0; k < around; k++) {
      // (its sides turn with its strands, so a furrow always runs along one: across them it was sawn)
      const round = (k / around + along[i] * twist) * Math.PI * 2;
      const back = Math.abs(Math.sin((k / around) * Math.PI * strands));
      const own = 1 + 0.07 * Math.sin(Math.floor((k / around) * strands) * 2.4 + 1);
      proud[i * around + k] = back;
      const r = thick[i] * own * (1 - depth * (1 - back) ** 1.6);
      at.push(middle.clone().addScaledVector(across, Math.cos(round) * r).addScaledVector(up, Math.sin(round) * r));
    }
  }
  const out = at.map((_, n) => {
    const [i, k] = [Math.floor(n / around), n % around];
    const on = (ring: number, side: number): Vec3 =>
      at[clamp(ring, 0, rings - 1) * around + ((side + around) % around)];
    return on(i, k + 1).clone().sub(on(i, k - 1)).cross(on(i + 1, k).clone().sub(on(i - 1, k))).normalize();
  });
  const mean = thick.reduce((sum, r) => sum + r, 0) / rings;
  return { cord, shape: strand(line.map((p) => p.toArray() as Vec3Tuple), thick), around, rings, at, out, proud, along, mean };
}

/** Cords wound round a limb: `count` of them round its middle line `along` (its radius at each point), `turns` from end
 *  to end, each `thick` of the limb's radius. */
export function windings(along: Vec3Tuple[], radii: number[], { count, turns, from = 0, thick = 0.5, tones, ...rest }:
{ count: number; turns: number; from?: number; thick?: number; tones: Tone[] } & Partial<Cord>): Cord[] {
  const { line, thick: limb, frames } = lineOf({ points: along, radii, tone: tones[0], rings: 2 });
  return Array.from({ length: count }, (_, k): Cord => {
    // (each its own thickness and its own wander: a cable's are alike, a root's never)
    const own = thick * (0.84 + ((k * 7) % 5) * 0.08);
    const points = frames.map(({ at, across, up }, i): Vec3Tuple => {
      const share = i / (line.length - 1);
      const round = (from + k / count + share * turns + 0.025 * Math.sin(i * 1.3 + k * 2.1)) * Math.PI * 2;
      const off = limb[i] * (1 - own);
      return at.clone().addScaledVector(across, Math.cos(round) * off).addScaledVector(up, Math.sin(round) * off)
        .toArray() as Vec3Tuple;
    });
    return { points, radii: limb.map((r) => r * own), tone: tones[k % tones.length], rings: 1, ...rest };
  });
}

/** The line of one of a cord's furrows (between its strands `groove` - 1 and `groove`), from share to share along it, a
 *  hair out of it: for what runs in it. */
export function grooveOf(cord: Cord, groove: number, from: number, to: number): Vec3[] {
  const { at, out, around, rings } = sheetOf(cord);
  const side = (groove * (cord.sides ?? PLAIN.sides)) % around;
  const [first, last] = [Math.round(from * (rings - 1)), Math.round(to * (rings - 1))];
  return Array.from({ length: last - first + 1 }, (_, k) => {
    const n = (first + k) * around + side;
    return at[n].clone().addScaledVector(out[n], 0.004);
  });
}

/** `geometry` moved with the joints `weigh` says, each of its points by where it is. */
export function skinnedBy(geometry: Geometry, weigh: Weigh): Geometry {
  const { position } = geometry.attributes;
  const [bones, shares] = [new Float32Array(position.count * 4), new Float32Array(position.count * 4)];
  for (let i = 0; i < position.count; i++) {
    weigh(position.getX(i), position.getY(i), position.getZ(i)).slice(0, 4).forEach(([bone, share], k) => {
      bones[i * 4 + k] = bone;
      shares[i * 4 + k] = share;
    });
  }
  geometry.setAttribute('skinIndex', new Attribute(bones, 4));
  geometry.setAttribute('skinWeight', new Attribute(shares, 4));
  if (!geometry.index) geometry.setIndex(Array.from({ length: position.count }, (_, i) => i));
  return geometry;
}

const _tone = new Vec3();

/** How deep in the shade of `others` a point is, looking out along `out` (0 to 1), and whether it's inside one. */
function beside(others: Shape[], at: Vec3, out: Vec3, shade: number): { crease: number; inside: number } {
  let crease = 0;
  let inside = Infinity;
  for (const { centre, radius, distance } of others) {
    const reach = radius + shade * 1.6;
    const [dx, dy, dz] = [at.x - centre[0], at.y - centre[1], at.z - centre[2]];
    if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
    inside = Math.min(inside, distance(at.x, at.y, at.z));
    const near = distance(at.x + out.x * shade * 0.45, at.y + out.y * shade * 0.45, at.z + out.z * shade * 0.45);
    const far = distance(at.x + out.x * shade, at.y + out.y * shade, at.z + out.z * shade);
    crease = Math.max(crease, clamp(1 - near / (shade * 0.45), 0, 1), 0.7 * clamp(1 - far / shade, 0, 1));
  }
  return { crease, inside };
}

/** `cords` as one geometry: their maps' v along each, what is buried in another left out. */
export function cordsOf(cords: Cord[], look: CordLook = {}): Geometry {
  const { weigh, tile = 0.3, shade = 0.06, dark = 0.78, tint } = look;
  const sheets = cords.map(sheetOf);
  const [positions, normals, colours, uvs]: number[][] = [[], [], [], []];
  const [bones, shares]: number[][] = [[], []];
  const index: number[] = [];
  const put = (at: Vec3, out: Vec3, tone: Vec3, u: number, v: number): number => {
    positions.push(at.x, at.y, at.z);
    normals.push(out.x, out.y, out.z);
    colours.push(tone.x, tone.y, tone.z);
    uvs.push(u, v);
    if (weigh) {
      const says = weigh(at.x, at.y, at.z);
      for (let i = 0; i < 4; i++) {
        bones.push(says[i]?.[0] ?? 0);
        shares.push(says[i]?.[1] ?? 0);
      }
    }
    return positions.length / 3 - 1;
  };
  sheets.forEach(({ cord, around, rings, at, out, proud, along, mean, shape }, own) => {
    const others = [...sheets.filter((other, i) => i !== own && touching(other.shape, shape, shade)).map((s) => s.shape),
      ...(look.beside ?? [])];
    const told = at.map((point, n) => beside(others, point, out[n], shade));
    const wraps = Math.max(1, Math.round((2 * Math.PI * mean) / tile * 2) / 2);
    const start = own * 0.37;
    const row = (i: number): number[] => Array.from({ length: around + 1 }, (_, k) => {
      const n = i * around + (k % around);
      const { crease } = told[n];
      _tone.set(...cord.tone).multiplyScalar((0.5 + 0.5 * smooth(0, 0.75, proud[n])) * (1 - dark * crease));
      tint?.(at[n], _tone, Math.max(crease, 0.6 * (1 - proud[n])), out[n].y);
      return put(at[n], out[n], _tone, start + (k / around) * wraps, start + along[i] / tile);
    });
    const laid = Array.from({ length: rings }, (_, i) => row(i));
    const buried = (i: number, k: number): boolean => told[i * around + (k % around)].inside < -0.012;
    for (let i = 0; i + 1 < rings; i++) {
      for (let k = 0; k < around; k++) {
        if (buried(i, k) && buried(i + 1, k) && buried(i, k + 1) && buried(i + 1, k + 1)) continue;
        const [a, b, c, d] = [laid[i][k], laid[i][k + 1], laid[i + 1][k], laid[i + 1][k + 1]];
        index.push(a, b, c, b, d, c);
      }
    }
    for (const end of cord.capped ? [0, rings - 1] : [rings - 1]) {
      const ring = laid[end];
      const middle = new Vec3();
      for (let k = 0; k < around; k++) middle.add(at[end * around + k]);
      middle.multiplyScalar(1 / around);
      const inner = end === 0 ? at[around] : at[(rings - 2) * around];
      const way = middle.clone().sub(inner).addScaledVector(at[end * around].clone().sub(inner), 0).normalize();
      const r = middle.distanceTo(at[end * around]);
      _tone.set(...cord.tone);
      const tip = put(middle.clone().addScaledVector(way, r * 0.5), way, _tone, start, start + along[end] / tile);
      for (let k = 0; k < around; k++) {
        index.push(...(end === 0 ? [ring[k + 1], ring[k], tip] : [ring[k], ring[k + 1], tip]));
      }
    }
  });
  const geometry = new Geometry();
  const set = (name: string, values: number[], size: number): void => {
    geometry.setAttribute(name, new Attribute(new Float32Array(values), size));
  };
  set('position', positions, 3);
  set('normal', normals, 3);
  set('color', colours, 3);
  set('uv', uvs, 2);
  if (weigh) {
    set('skinIndex', bones, 4);
    set('skinWeight', shares, 4);
  }
  geometry.setIndex(index);
  return geometry;
}

const touching = (a: Shape, b: Shape, by: number): boolean => (
  Math.hypot(a.centre[0] - b.centre[0], a.centre[1] - b.centre[1], a.centre[2] - b.centre[2]) < a.radius + b.radius + by * 2
);
