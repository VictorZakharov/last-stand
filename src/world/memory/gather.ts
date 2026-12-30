// What the old village is put together from (village.ts, dressing.ts): pieces gathered by what they're made of and merged,
// each of its own tone, and the shapes rough things are made of: hewn stone, a splintered board, straw, a tuft of grass.
import { Color, Euler, floats, Geometry, type LitMaterial, Mat4, mergeGeometries, Mesh, type Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import { clamp } from '../../util';

export type Stuff = 'stone' | 'plaster' | 'timber' | 'thatch' | 'ground' | 'leaves' | 'grass' | 'straw' | 'iron' | 'cloth';
export type Rng = () => number;

const _e = new Euler(), _q = new Quat(), _m = new Mat4(), _c = new Color();

/** A place at (x, y, z) in the frame `at`, turned `turn` about y and leant. */
export function put(at: Mat4, x: number, y: number, z: number, turn = 0, leanX = 0, leanZ = 0): Mat4 {
  return at.clone().multiply(_m.compose(new Vec3(x, y, z), _q.setFromEuler(_e.set(leanX, turn, leanZ, 'YXZ')), new Vec3(1, 1, 1)));
}

/** Its picture laid by where it stands: every piece at one grain, none stretched (`g` unindexed or its faces apart). */
export function grained(g: Geometry, tiles = 0.6): Geometry {
  const { position, normal } = g.attributes, n = position.count, uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const [a, b, c] = [Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))];
    uv[i * 2] = (a > b && a > c ? z : x) * tiles;
    uv[i * 2 + 1] = (b > a && b > c ? z : y) * tiles;
  }
  return g.setAttribute('uv', floats(uv, 2));
}

/** A timber's picture, its grain (up the picture) laid down its longest way. */
export function alongGrain(g: Geometry): Geometry {
  g.computeBoundingBox();
  const size = g.boundingBox!.getSize(new Vec3()).toArray(), long = size.indexOf(Math.max(...size)), a = (long + 1) % 3, b = (long + 2) % 3;
  const { position, normal } = g.attributes, uv = new Float32Array(position.count * 2), start = (size[0] * 7.3 + size[1] * 3.1) % 1;
  for (let i = 0; i < position.count; i++) {
    const at = [position.getX(i), position.getY(i), position.getZ(i)], n = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    uv[i * 2] = start + at[Math.abs(n[a]) > Math.abs(n[b]) ? b : a] * 0.9;
    uv[i * 2 + 1] = start + at[Math.abs(n[long]) > 0.8 ? a : long] * 0.6;
  }
  return g.setAttribute('uv', floats(uv, 2));
}

/** Each point of it toned by `tone` (its place and which way it faces). */
export function toned(g: Geometry, tone: (at: Vec3, up: number, into: Color) => void): Geometry {
  const { position, normal } = g.attributes, out = new Float32Array(position.count * 3), at = new Vec3();
  for (let i = 0; i < position.count; i++) {
    tone(at.fromBufferAttribute(position, i), normal.getY(i), _c);
    _c.toArray(out, i * 3);
  }
  return g.setAttribute('color', floats(out, 3));
}

/** Pieces gathered by what they're made of, and merged. */
export class Gather {
  private readonly by = new Map<Stuff, Geometry[]>();
  constructor(private readonly rng: Rng) {}

  /** One piece, laid at `at`: of its own colours if it has any, else of `hex`, a little its own shade. */
  add(g: Geometry, stuff: Stuff, hex: number, at = new Mat4()): void {
    const flat = g.index ? g.toNonIndexed() : g;
    // (a timber's grain runs its length, however it's laid: by its place, a beam's ran across it, like a washboard)
    if (stuff === 'timber') alongGrain(flat);
    flat.applyMatrix4(at);
    const n = flat.attributes.position.count;
    if (!flat.attributes.color) {
      const c = new Color(hex).multiplyScalar(0.8 + 0.36 * this.rng());
      flat.setAttribute('color', floats(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    }
    if (stuff !== 'timber') grained(flat);
    for (const name of Object.keys(flat.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) flat.deleteAttribute(name);
    const list = this.by.get(stuff) ?? [];
    list.push(flat);
    this.by.set(stuff, list);
  }

  build(parent: Node, mats: Record<Stuff, LitMaterial>): void {
    for (const [stuff, list] of this.by) {
      const mesh = new Mesh(mergeGeometries(list), mats[stuff]);
      mesh.castShadow = !['ground', 'grass', 'straw'].includes(stuff);
      mesh.receiveShadow = true;
      mesh.name = `old ${stuff}`;
      parent.add(mesh);
    }
  }
}

/** A beam or a board: a box, its arrises off where they'd be seen (a thin board's aren't, at nine times the triangles). */
export const block = (w: number, h: number, d: number, worn = 0.04): Geometry =>
  (Math.min(w, h, d) < 0.11 || worn === 0 ? shapes.box(w, h, d) : shapes.roundedBox(w, h, d, 1, Math.min(worn, h * 0.3, d * 0.3, w * 0.3))).translate(0, h / 2, 0);

/** Its faces taken apart, each turned `share` of the way from the smooth to its own plane. */
function faceted(g: Geometry, share: number): Geometry {
  const out = g.toNonIndexed(), { position, normal } = out.attributes, [a, b, c, own, n] = Array.from({ length: 5 }, () => new Vec3());
  for (let i = 0; i < position.count; i += 3) {
    a.fromBufferAttribute(position, i);
    own.crossVectors(b.fromBufferAttribute(position, i + 1).sub(a), c.fromBufferAttribute(position, i + 2).sub(a)).normalize();
    for (let k = i; k < i + 3; k++) {
      n.fromBufferAttribute(normal, k).lerp(own, share).normalize();
      normal.setXYZ(k, n.x, n.y, n.z);
    }
  }
  return out;
}

const MOSS = new Color(0x46562c), LICHEN = new Color(0xa9a78c);
/** A stone split from the rock and roughly squared, its foot at the origin: no face flat, its arrises knocked about, dark
 *  where it meets its neighbours, moss on its top and lichen in patches. `fine`: how long a face's steps are (m). */
export function hewn(w: number, h: number, d: number, hex: number, seed: number, fine = 0.2): Geometry {
  const steps = (m: number): number => Math.max(2, Math.round(m / fine));
  const g = shapes.box(w, h, d, steps(w), steps(h), steps(d)), { position } = g.attributes, at = new Vec3();
  const size = Math.min(w, h, d), depths = new Float32Array(position.count), salt = seed % 997;
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const [x, y, z] = [at.x / w * 2, at.y / h * 2, at.z / d * 2];
    // (how near a corner: 1 in a face's middle, 1.15 at a corner, which is what's broken off)
    const out = (x ** 8 + y ** 8 + z ** 8) ** (1 / 8);
    const lump = valueNoise3(at.x * 2.6 + seed, at.y * 3.4, at.z * 2.6, salt) - 0.5;
    const chip = valueNoise3(at.x * 9 + seed, at.y * 9, at.z * 9, salt + 1) - 0.5;
    const cut = valueNoise3(at.x * 4.4, at.y * 4.4 + seed, at.z * 4.4, salt + 2);
    // (a corner here and there gone altogether)
    const off = (out - 1) * (0.3 + 3.4 * clamp(cut - 0.55, 0, 1));
    const k = 1 - off + (0.17 * lump + 0.13 * chip) * Math.min(1, size * 1.6);
    position.setXYZ(i, at.x * k, at.y * k, at.z * k);
    depths[i] = clamp(0.9 * (out - 1) / 0.12 - 1.5 * chip - 0.6 * lump, 0, 1);
  }
  g.translate(0, h / 2, 0).computeVertexNormals();
  // (half each face's own: struck from the rock, its planes meet at an edge; smoothed whole, the wall was of pillows)
  const stone = faceted(g, 0.6), depth = Array.from(g.index!.array, (n) => depths[n]);
  const base = new Color(hex).multiplyScalar(0.82 + 0.36 * valueNoise3(seed * 1.7, 0.5, 0.5, 7));
  let i = 0;
  return toned(stone, (p, up, into) => {
    const grown = valueNoise3(p.x * 3 + seed, p.y * 3, p.z * 3, 11), crust = valueNoise3(p.x * 6 + seed, p.y * 6, p.z * 6, 12);
    into.copy(base).multiplyScalar(0.86 + 0.34 * valueNoise3(p.x * 5, p.y * 5 + seed, p.z * 5, 13));
    if (crust > 0.66) into.lerp(LICHEN, 0.4);
    if (up > 0.35 && grown > 0.42) into.lerp(MOSS, Math.min(0.8, (grown - 0.42) * 4) * up);
    into.multiplyScalar(1 - 0.55 * depth[i++]);
  });
}

/** A board or a beam broken off short: its far end in splinters. */
export function broken(long: number, wide: number, thick: number, rng: Rng): Geometry {
  const parts = [shapes.box(long * 0.72, thick, wide).translate(long * 0.36, 0, 0)];
  const slivers = Math.max(3, Math.round(wide / 0.045));
  for (let k = 0; k < slivers; k++) {
    const w = wide / slivers, reach = long * (0.08 + 0.26 * rng());
    parts.push(shapes.cone(w * 0.7, reach, 4).scale(1, 1, thick / w * 0.7).rotateY(rng()).rotateZ(-Math.PI / 2)
      .translate(long * 0.72 + reach / 2 - 0.01, (rng() - 0.5) * thick * 0.4, (k + 0.5) * w - wide / 2));
  }
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}

/** Flat slips laid by `place` (n of them): straw, reeds, blades. `place` gives each one's foot, its tip, its width and tone. */
export function slips(n: number, place: (k: number, foot: Vec3, tip: Vec3, side: Vec3) => { wide: number; tone: Color; tipTone?: Color }): Geometry {
  const at = new Float32Array(n * 9), up = new Float32Array(n * 9), tones = new Float32Array(n * 9);
  const foot = new Vec3(), tip = new Vec3(), side = new Vec3(), along = new Vec3(), face = new Vec3();
  for (let k = 0; k < n; k++) {
    const { wide, tone, tipTone = tone } = place(k, foot, tip, side);
    side.normalize();
    face.crossVectors(side, along.subVectors(tip, foot)).normalize();
    for (let v = 0; v < 3; v++) {
      const p = v === 2 ? tip : along.copy(foot).addScaledVector(side, (v ? 0.5 : -0.5) * wide), c = v === 2 ? tipTone : tone;
      p.toArray(at, k * 9 + v * 3);
      face.toArray(up, k * 9 + v * 3);
      c.toArray(tones, k * 9 + v * 3);
    }
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('normal', floats(up, 3));
  g.setAttribute('color', floats(tones, 3));
  return g;
}
