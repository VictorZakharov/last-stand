// What the village's animals are made of: a soft body sculpted standing (entities/models/sdf.ts), coloured in its
// vertices and skinned to a skeleton of its own, with its fur, ears, eyes and hooves set on it, all as one geometry.
// Each kind's own shape is its file's (cat.ts, dog.ts, goat.ts, hen.ts). The frame: +z ahead, y up from the ground, m.
import { Attribute, Box3, Color, Geometry, mergeGeometries, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { distanceOf, ellipsoid, fieldOf, IDENTITY, type Part, type Shape } from '../../entities/models/sdf';
import { surfaceNetsSteps } from '../../entities/models/surfaceNets';
import { mulberry } from '../../util';
import { tinted, type Tone } from '../houseKit';
import { BARE, combed } from './coat';

export const v = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
export type P3 = readonly [number, number, number];
export type Tones = (at: Vec3, normal: Vec3, into: Color) => void;
export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const ramp = (a: number, b: number, x: number): number => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); };

/** A joint as it stands: its name, what it hangs from and where it is. */
export type Joint = [name: string, parent: string | null, at: P3];
/** A skeleton's joints, and each one's number and place by its name. */
export interface Rig { joints: readonly Joint[]; bone: Map<string, number>; at: Map<string, P3> }
export const rigOf = (joints: readonly Joint[]): Rig =>
  ({ joints, bone: new Map(joints.map(([name], k) => [name, k])), at: new Map(joints.map(([name, , at]) => [name, at])) });

/** Shapes that move with a joint of `rig`, run into what's near them by `blend` (m). */
export const partsOn = (rig: Rig) => {
  const on = (bone: string, shape: Shape, blend: number): Part => ({ shape, frame: IDENTITY, blend, bones: [[rig.bone.get(bone)!, 1]] });
  return {
    egg: (bone: string, at: P3, r: P3, blend: number): Part => on(bone, ellipsoid(...at, ...r), blend),
    limb: (bone: string, a: P3, b: P3, ra: number, rb: number, blend: number): Part => on(bone, taper(v(...a), v(...b), ra, rb), blend),
  };
};

/** A limb's length from `a` to `b`, `ra` thick at the one and `rb` at the other. */
export function taper(a: Vec3, b: Vec3, ra: number, rb: number): Shape {
  const way = b.clone().sub(a), long2 = Math.max(way.lengthSq(), 1e-12);
  return {
    distance: (x, y, z) => {
      const t = Math.min(1, Math.max(0, ((x - a.x) * way.x + (y - a.y) * way.y + (z - a.z) * way.z) / long2));
      return Math.hypot(x - a.x - way.x * t, y - a.y - way.y * t, z - a.z - way.z * t) - (ra + (rb - ra) * t);
    },
    centre: a.clone().add(b).multiplyScalar(0.5).toArray(),
    radius: Math.sqrt(long2) / 2 + Math.max(ra, rb),
  };
}
/** What a skin's made of before it's one geometry. */
export interface Piece { geometry: Geometry; bone?: string }


/** `geometry`'s points given to the bones of the parts they're nearest, softly from one to the next. */
function* skinned(geometry: Geometry, parts: Part[], bones: number, soft: number): Generator<void, void, undefined> {
  const at = geometry.attributes.position, n = at.count, indices = new Float32Array(n * 4), weights = new Float32Array(n * 4);
  const near = new Float64Array(bones);
  for (let i = 0; i < n; i++) {
    near.fill(1);
    let least = 1;
    for (const part of parts) {
      const d = distanceOf(part, at.getX(i), at.getY(i), at.getZ(i)), bone = part.bones[0][0];
      if (d < near[bone]) near[bone] = d;
      if (d < least) least = d;
    }
    const best = [...near.keys()].sort((a, b) => near[a] - near[b]).slice(0, 4), shares = best.map((b) => Math.exp(-(near[b] - least) / soft));
    const all = shares.reduce((a, b) => a + b, 0);
    best.forEach((bone, k) => { indices[i * 4 + k] = bone; weights[i * 4 + k] = shares[k] / all; });
    if (i % 700 === 699) yield;
  }
  geometry.setAttribute('skinIndex', new Attribute(indices, 4));
  geometry.setAttribute('skinWeight', new Attribute(weights, 4));
}

/** Its hooves as they're seen from across a meadow, a block each (`broad` from its middle, `high`, m): without, a body
 *  that leaves its toes off stood that much off the grass. */
export const hoofsAfar = (feet: readonly (readonly [bone: string, x: number, z: number])[], broad: number, high: number, tone: Tone): Piece[] =>
  feet.map(([bone, x, z]) => ({ bone, geometry: tinted(shapes.cylinder(broad * 0.84, broad, high, 7, 1).translate(x, high / 2, z), tone) }));

/** An eye at `side` as it's seen from across a meadow: a dark bead. Its ball alone there was a bright one. */
export const eyeAfar = (side: number, { x, y, z, r }: EyeAt, iris: number): Piece =>
  ({ bone: 'head', geometry: tinted(shapes.sphere(r * 1.02, 7, 5).translate(side * x, y, z), new Color(iris).multiplyScalar(0.16).getHex()) });

/** `geometry`'s mouth parted along its lips, from `front` back to their `corner` ([y, z]): what's over them stays with the
 *  skull and what's under goes with the jaw, softly from `edge` (m) about them and wider up the cheek. By the nearest
 *  alone, a cow's nose went some of the way with her jaw as she chewed. */
export function lipped(geometry: Geometry, rig: Rig, front: readonly [number, number], corner: readonly [number, number], edge: number): Geometry {
  const { position, skinIndex, skinWeight } = geometry.attributes, skull = rig.bone.get('head')!, jaw = rig.bone.get('jaw')!;
  for (let i = 0; i < position.count; i++) {
    const bones = [0, 1, 2, 3].map((k) => skinIndex.getComponent(i, k)), shares = bones.map((_, k) => skinWeight.getComponent(i, k));
    const at = bones.indexOf(jaw), y = position.getY(i), z = position.getZ(i);
    if (at < 0 || shares[at] < 0.002) continue;
    const back = Math.max(0, corner[1] - z), wide = edge + back * 0.7;
    const line = corner[0] + (front[0] - corner[0]) * clamp01((z - corner[1]) / (front[1] - corner[1])) + back * 0.5;
    const under = ramp(wide, -wide, y - line), k = bones.indexOf(skull), least = shares.indexOf(Math.min(...shares)), to = k < 0 ? least : k;
    const both = shares[at] + (k < 0 || k === at ? 0 : shares[k]), hangs = Math.min(both, shares[at] + (both - shares[at]) * 0.7 * (back > 0 ? 0 : 1)) * under;
    if (to === at) continue;
    const left = shares[to] * (k < 0 ? 1 : 0);
    skinIndex.setComponent(i, to, skull); skinWeight.setComponent(i, to, both - hangs + left);
    skinWeight.setComponent(i, at, hangs);
  }
  return geometry;
}

/** `parts` meshed on a grid of `cell`, coloured and skinned; with its `rig`, its hair combed over it (coat.ts). */
export function* pelt(parts: Part[], box: Box3, cell: number, tones: Tones, bones: number, soft = cell * 2.1, rig?: Rig): Generator<void, Geometry, undefined> {
  const net = yield* surfaceNetsSteps(fieldOf(parts), box, cell), n = net.positions.length / 3;
  const colours = new Float32Array(n * 3), uv = new Float32Array(n * 2), at = v(0, 0, 0), normal = v(0, 0, 0), tone = new Color();
  for (let k = 0; k < n; k++) {
    at.fromArray(net.positions, k * 3);
    normal.fromArray(net.normals, k * 3);
    tones(at, normal, tone);
    tone.toArray(colours, k * 3);
    uv[k * 2] = (at.x + at.z) * 1.7;
    uv[k * 2 + 1] = at.y * 1.7;
    if (k % 2000 === 1999) yield;
  }
  const g = new Geometry();
  g.setAttribute('position', new Attribute(net.positions, 3));
  g.setAttribute('normal', new Attribute(net.normals, 3));
  g.setAttribute('uv', new Attribute(uv, 2));
  g.setAttribute('color', new Attribute(colours, 3));
  g.setIndex(new Attribute(net.index, 1));
  yield* skinned(g, parts, bones, soft);
  return rig ? combed(g, rig) : g;
}

/** How a tuft at a point of the skin lies: how long it is (m), how far it stands off (a share of its length) and how
 *  wide it is, the way it lies written into `flow`; null where none grows. With an `edge` it's a feather, round at its
 *  end and that many times as bright there. `varies`: how unlike each other they are in tone (0.22 of it as they come);
 *  `flat`: seen from above alone, half the weight, for hair that lies close. */
export type Lies = (at: Vec3, up: Vec3, flow: Vec3) => { long: number; stands?: number; wide?: number; edge?: number; varies?: number; flat?: boolean } | null;
/** Tufts of its fur standing a little off the pelt, so its edge is hair and not a line: `count` of them, each of the
 *  colour and the bones of the skin it grows from, lying back along its body and down its legs. With its coat's `tones`
 *  each is painted where it stands, between the skin's corners too: marks finer than the skin holds. */
export function fur(skin: Geometry, count: number, seed: number, lies: Lies, tones?: Tones): Geometry {
  const rng = mulberry(seed), { position, normal, uv, color, skinIndex, skinWeight } = skin.attributes, total = position.count * 3;
  const out: Record<'position' | 'normal' | 'uv' | 'color' | 'skinIndex' | 'skinWeight', number[]> = { position: [], normal: [], uv: [], color: [], skinIndex: [], skinWeight: [] };
  const at = v(0, 0, 0), up = v(0, 0, 0), flow = v(0, 0, 0), across = v(0, 0, 0), tint = new Color();
  for (let made = 0, tries = 0; made < count && tries < count * 30; tries++) {
    const i = Math.min(position.count - 1, Math.floor(rng() * total / 3));
    at.fromBufferAttribute(position, i);
    up.fromBufferAttribute(normal, i);
    tint.setRGB(color.getX(i), color.getY(i), color.getZ(i));
    if (tones) {
      flow.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.0045);
      at.add(flow.addScaledVector(up, -flow.dot(up)));
      tones(at, up, tint);
    }
    flow.set((rng() - 0.5) * 0.5, 0, 0);
    const how = lies(at, up, flow);
    if (!how) continue;
    const long = how.long * (0.7 + rng() * 0.6);
    flow.addScaledVector(up, -flow.dot(up)).normalize().addScaledVector(up, how.stands ?? 0.24).normalize();
    across.crossVectors(flow, up).normalize().multiplyScalar(long * (how.wide ?? 0.17));
    const tip = at.clone().addScaledVector(flow, long), foot0 = at.clone().addScaledVector(up, -0.001);
    const varies = how.varies ?? 0.22, tone = 1.03 + (rng() - 0.5) * varies, { edge } = how, out3 = at.clone().addScaledVector(flow, long * 0.62).addScaledVector(up, long * 0.05);
    const corners = edge === undefined ? [foot0.clone().add(across), foot0.clone().sub(across), tip]
      : [foot0.clone().addScaledVector(across, 0.6), foot0.clone().addScaledVector(across, -0.6), tip, out3.clone().add(across), out3.clone().sub(across)];
    const ends = edge === undefined ? [1, 1, 1.1] : [0.8, 0.8, edge, 1, 1];
    const faces = edge === undefined ? how.flat ? [[1, 0, 2]] : [[0, 1, 2], [1, 0, 2]] : how.flat ? [[3, 4, 2], [1, 0, 3], [4, 1, 3]] : [[0, 1, 3], [1, 4, 3], [3, 4, 2], [1, 0, 3], [4, 1, 3], [4, 3, 2]];
    for (const order of faces) for (const k of order) {
      out.position.push(...corners[k].toArray());
      out.normal.push(up.x, up.y, up.z);
      out.uv.push(uv.getX(i), uv.getY(i));
      for (const c of [tint.r, tint.g, tint.b]) out.color.push(Math.min(1, c * tone * ends[k]));
      for (const g of [skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)]) out.skinIndex.push(g);
      for (const g of [skinWeight.getX(i), skinWeight.getY(i), skinWeight.getZ(i), skinWeight.getW(i)]) out.skinWeight.push(g);
    }
    made++;
  }
  const g = new Geometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['skinIndex', 4], ['skinWeight', 4]] as const) {
    g.setAttribute(name, new Attribute(Float32Array.from(out[name]), size));
  }
  return g;
}

/** Everything as one skinned geometry; what's set on a bone of its own (an eye, a nose, a hoof) has no hair on it. */
export function whole(pieces: Piece[], rig: Rig): Geometry {
  const names = ['position', 'normal', 'uv', 'color', 'skinIndex', 'skinWeight'];
  return mergeGeometries(pieces.map(({ geometry, bone }) => {
    const n = geometry.attributes.position.count, out = new Geometry();
    if (bone !== undefined) {
      const weight = new Float32Array(n * 4), index = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { weight[i * 4] = 1; index[i * 4] = rig.bone.get(bone)!; }
      geometry.setAttribute('skinIndex', new Attribute(index, 4));
      geometry.setAttribute('skinWeight', new Attribute(weight, 4));
      geometry.setAttribute('uv', new Attribute(new Float32Array(n * 2).fill(BARE), 2));
    }
    for (const name of names) out.setAttribute(name, geometry.attributes[name]);
    out.setIndex(geometry.index ?? new Attribute(Uint32Array.from({ length: n }, (_, k) => k), 1));
    return out;
  }));
}

/** A leaf of skin, for an ear: along `spine` from its root to its tip, `wide` (m) either side at each share of the way,
 *  its edges curled toward `faces` by `cup`; the side away from `faces` in `out`, the side toward it in `within`. */
export function leaf(spine: readonly Vec3[], wide: (t: number) => number, faces: Vec3, cup: number, out: Tone, within: Tone): Geometry[] {
  const rows = 10, cols = 8, at = (t: number): Vec3 => {
    const k = Math.min(spine.length - 2, Math.floor(t * (spine.length - 1))), f = t * (spine.length - 1) - k;
    const [a, b, c, d] = [spine[Math.max(0, k - 1)], spine[k], spine[k + 1], spine[Math.min(spine.length - 1, k + 2)]];
    return a.clone().multiplyScalar(-0.5 * f + f * f - 0.5 * f ** 3).addScaledVector(b, 1 - 2.5 * f * f + 1.5 * f ** 3)
      .addScaledVector(c, 0.5 * f + 2 * f * f - 1.5 * f ** 3).addScaledVector(d, -0.5 * f * f + 0.5 * f ** 3);
  };
  const sheet = (inward: boolean): Geometry => {
    const position: number[] = [], index: number[] = [];
    let toward = faces.clone().normalize();
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, on = at(t), way = at(Math.min(1, t + 0.02)).sub(at(Math.max(0, t - 0.02))).normalize();
      toward = toward.clone().addScaledVector(way, -toward.dot(way)).normalize();
      const across = new Vec3().crossVectors(way, toward), w = wide(t);
      for (let i = 0; i <= cols; i++) {
        const u = i / cols * 2 - 1, a = u * cup;
        position.push(...on.clone().addScaledVector(across, w * (cup > 0.01 ? Math.sin(a) / Math.sin(Math.min(cup, Math.PI / 2)) : u))
          .addScaledVector(toward, w * (1 - Math.cos(a)) + (inward ? w * 0.06 + 0.0006 : 0)).toArray());
      }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const p = j * (cols + 1) + i, q = p + cols + 1;
      index.push(...(inward ? [p, p + 1, q, p + 1, q + 1, q] : [p, q, p + 1, p + 1, q, q + 1]));
    }
    const g = new Geometry();
    g.setAttribute('position', new Attribute(Float32Array.from(position), 3));
    g.setAttribute('uv', new Attribute(new Float32Array(position.length / 3 * 2), 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  return [tinted(sheet(false), out), tinted(sheet(true), within)];
}

/** An eye's place on the left of a head (m), how big it is, how far out it's turned (rad) and up, its pupil's half width
 *  and height as shares of it, and how far its lid stands open. */
export interface EyeAt { x: number; y: number; z: number; r: number; out: number; pupil: readonly [number, number]; open: number }
/** An eye: its iris ringed darker, its pupil, the sky's light in it, and its lid, which hangs from the joint `lids`. */
export function eyeOf(side: number, { x, y, z, r, out, pupil, open }: EyeAt, iris: number, lid: number): Piece[] {
  const turn = side * out, colour = new Color(iris), deep = colour.clone().multiplyScalar(0.3);
  const place = (g: Geometry): Geometry => g.rotateY(turn).translate(side * x, y, z);
  const ball = tinted(shapes.sphere(r, 18, 12), (px, py, pz, into) => {
    into.copy(colour).multiplyScalar(0.8 + 0.35 * clamp01(-py / r + 0.5)).lerp(deep, ramp(0.6, 0.86, Math.hypot(px, py) / r));
    return pz < 0 ? into.copy(deep) : into;
  });
  const dark = tinted(shapes.sphere(1, 10, 8).scale(r * pupil[0], r * pupil[1], r * 0.18).translate(0, 0, r * 0.93), 0x060404);
  const light = tinted(shapes.sphere(r * 0.15, 7, 5).translate(r * (0.22 - side * 0.12), r * 0.36, r * 0.94), 0xffffff);
  const over = tinted(shapes.sphere(r * 1.15, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2), lid);
  return [...[ball, dark, light].map((g) => ({ bone: 'head', geometry: place(g) })),
    { bone: 'lids', geometry: over.rotateX(-open).translate(side * x, y, z) }];
}
