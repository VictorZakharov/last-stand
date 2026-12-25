// How what stands past the palisade is put up (world/places/vistas.ts): hundreds of stones, leaves and trees a view,
// each laid straight into one geometry in the houses' grain, so a whole view is one draw and none is a node of its own.
import { Attribute, Color, Euler, Geometry, Mat4, Quat, Vec3, type Mesh } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { valueNoise3 } from '../../core/patterns';
import type { Blocks, HouseMats, Tone } from '../houseKit';

const P = new Vec3(), N = new Vec3(), S = new Vec3(), Q = new Quat(), E = new Euler(), M = new Mat4(), T = new Color();

export class Pile {
  detail?: Pile;
  private readonly at: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly colour: number[] = [];

  /** `g` toned (its own frame, m), stood at (x, y, z), turned about y and tipped about x and z (rad). */
  put(g: Geometry, tone: Tone, x: number, y: number, z: number, turn = 0, tip = 0, roll = 0, size: number | readonly [number, number, number] = 1): void {
    const s = typeof size === 'number' ? [size, size, size] as const : size, { position, normal } = g.attributes, { index } = g, n = index ? index.count : position.count;
    Q.setFromEuler(E.set(tip, turn, roll, 'YXZ'));
    M.compose(P.set(x, y, z), Q, S.set(...s));
    if (typeof tone === 'number') T.set(tone);
    for (let i = 0; i < n; i++) {
      const k = index ? index.getX(i) : i;
      P.fromBufferAttribute(position, k);
      if (typeof tone !== 'number') tone(P.x * s[0], P.y * s[1], P.z * s[2], T);
      this.uv.push((P.x + P.z) * s[0] * 0.5, (P.y + P.z * 0.3) * s[1] * 0.5);
      P.applyMatrix4(M);
      N.fromBufferAttribute(normal, k);
      N.set(N.x / s[0], N.y / s[1], N.z / s[2]).applyQuaternion(Q).normalize();
      this.at.push(P.x, P.y, P.z);
      this.normal.push(N.x, N.y, N.z);
      this.colour.push(T.r, T.g, T.b);
    }
  }
  /** A triangle or more of its own, by its corners (m), facing `up` or the way it's wound; each corner's colour. */
  face(corners: readonly (readonly [number, number, number])[], colours: readonly Color[], up?: readonly [number, number, number]): void {
    for (let i = 0; i + 2 < corners.length; i += 3) {
      const [a, b, c] = [corners[i], corners[i + 1], corners[i + 2]];
      if (up) N.set(...up); else N.set((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])).normalize();
      [a, b, c].forEach((p, k) => {
        const tone = colours[(i + k) % colours.length];
        this.at.push(...p);
        this.normal.push(N.x, N.y, N.z);
        this.uv.push((p[0] + p[2]) * 0.5, p[1] * 0.5);
        this.colour.push(tone.r, tone.g, tone.b);
      });
    }
  }
  /** All of it as one mesh in `b`. */
  lay(b: Blocks, H: HouseMats): Mesh {
    const g = new Geometry();
    for (const [name, values, size] of [['position', this.at, 3], ['normal', this.normal, 3], ['uv', this.uv, 2], ['color', this.colour, 3]] as const) g.setAttribute(name, new Attribute(Float32Array.from(values), size));
    if (this.detail) {
      const group = b.at(0, 0, 0);
      group.g.name = 'near fleece';
      group.g.userData.mergeApart = true;
      group.g.userData.fleece = true;
      this.detail.lay(group, H);
    }
    const mesh = b.mesh(g, H.dressed);
    mesh.castShadow = false;
    return mesh;
  }
}

const cut = new Map<string, Geometry>();
/** A block one metre each way standing on its foot, its corners knocked about: `kind` of six. */
export function hewn(kind: number): Geometry {
  const key = `hewn${kind % 6}`;
  let g = cut.get(key);
  if (!g) {
    g = shapes.box(1, 1, 1).toNonIndexed();
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), off = (n: number): number => (valueNoise3(x * 3.1 + kind * 5 + n, y * 3.1 + n * 2, z * 3.1, 9) - 0.5) * 0.13;
      p.setXYZ(i, x + off(1), y + 0.5 + off(5) * 0.7, z + off(9));
    }
    g.computeVertexNormals();
    cut.set(key, g);
  }
  return g;
}
/** Stone toned `tone`, blotched, lichened and darker at its foot (`low`, m of its own). */
export const stone = (tone: number, seed: number, moss = 0.35): Tone => {
  const base = new Color(tone), green = new Color(0x5b6638);
  return (x, y, z, into) => {
    const patch = valueNoise3(x * 0.9 + seed, y * 0.9, z * 0.9 + seed * 2, 4), fine = valueNoise3(x * 5 + seed, y * 5, z * 5, 5);
    return into.copy(base).multiplyScalar(0.62 + 0.42 * patch + 0.2 * fine).lerp(green, Math.max(0, patch - 0.45) * 2 * moss);
  };
};

/** A fir `kind` of four, one high, its boughs in tiers. */
export function fir(kind: number): Geometry {
  const key = `fir${kind % 4}`;
  let g = cut.get(key);
  if (!g) {
    const at: number[] = [], tiers = 5, sides = 9;
    for (let k = 0; k < tiers; k++) {
      const foot = 0.13 + k * 0.165, top = foot + 0.3 - k * 0.012, r = 0.215 * (1 - k / tiers) ** 0.85 + 0.02;
      for (let s = 0; s < sides; s++) {
        const rim = (n: number): [number, number, number] => { const a = (n % sides) / sides * Math.PI * 2 + k * 0.7 + kind, out = r * (0.78 + 0.4 * valueNoise3((n % sides) * 1.7, k * 2.3, kind * 3, 3)); return [Math.sin(a) * out, foot - 0.035 * (n % 2), Math.cos(a) * out]; };
        at.push(...rim(s), ...rim(s + 1), 0, Math.min(1, top), 0, ...rim(s + 1), ...rim(s), 0, foot + 0.05, 0);
      }
    }
    for (let s = 0; s < 5; s++) { const [a, b] = [s, s + 1].map((n) => n / 5 * Math.PI * 2); at.push(Math.sin(a) * 0.022, 0, Math.cos(a) * 0.022, Math.sin(b) * 0.022, 0, Math.cos(b) * 0.022, 0, 0.3, 0); }
    g = new Geometry();
    g.setAttribute('position', new Attribute(Float32Array.from(at), 3));
    g.computeVertexNormals();
    cut.set(key, g);
  }
  return g;
}
export const firTone = (shade: number, tall: number): Tone => (x, y, z, into) => {
  const h = y / tall, out = Math.hypot(x, z) / tall;
  if (out < 0.03 && h < 0.13) return into.set(0x4a3524);
  return into.set(0x2c4526).multiplyScalar(shade * (0.55 + 0.45 * h + out * 2.2));
};
/** A broad tree's crown `kind` of four, one across: a cloud of leaves in lobes. */
export function crown(kind: number): Geometry {
  const key = `crown${kind % 4}`;
  let g = cut.get(key);
  if (!g) {
    g = shapes.icosahedron(0.5, 2);
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      P.fromBufferAttribute(p, i);
      const lobes = valueNoise3(P.x * 4.2 + kind * 7, P.y * 4.2, P.z * 4.2, 6), leaf = valueNoise3(P.x * 13, P.y * 13 + kind, P.z * 13, 7);
      P.multiplyScalar(0.7 + 0.45 * lobes + 0.17 * leaf);
      p.setXYZ(i, P.x, P.y * 0.86, P.z);
    }
    g.computeVertexNormals();
    // (lit round as a whole and by its lobes)
    for (let i = 0; i < p.count; i++) { P.fromBufferAttribute(p, i).normalize(); N.fromBufferAttribute(n, i).multiplyScalar(0.6).add(P).normalize(); n.setXYZ(i, N.x, N.y, N.z); }
    cut.set(key, g);
  }
  return g;
}
export const leafTone = (tone: number, high: number): Tone => (x, y, z, into) => into.set(tone).multiplyScalar((0.55 + 0.5 * Math.max(0, Math.min(1, y / high + 0.5))) * (0.7 + 0.6 * valueNoise3(x * 2.6, y * 2.6, z * 2.6, 8)));

const TRUNK = shapes.cylinder(0.6, 1, 1, 6).translate(0, 0.5, 0);
/** A broad tree `high` stood at (x, y, z): its trunk and two or three clouds of leaves. */
export function broadleaf(pile: Pile, rng: () => number, x: number, y: number, z: number, high: number, tone = 0x5f7a35): void {
  const wide = high * (0.62 + rng() * 0.25);
  pile.put(TRUNK, 0x4c3a2a, x, y - 0.1, z, 0, 0, 0, [high * 0.035, high * 0.5, high * 0.035]);
  pile.put(crown(Math.floor(rng() * 4)), leafTone(tone, high * 0.6), x, y + high * 0.64, z, rng() * 6, 0, 0, [wide, high * 0.72, wide]);
  const a = rng() * 6.28;
  pile.put(crown(Math.floor(rng() * 4)), leafTone(tone, high * 0.4), x + Math.sin(a) * wide * 0.32, y + high * 0.46, z + Math.cos(a) * wide * 0.32, rng() * 6, 0, 0, wide * 0.62);
  // (sprays of leaves standing out of it, so its edge against the sky is a tree's)
  const size = high * 0.085, bright = new Color(tone);
  for (let k = 0; k < 110; k++) {
    const t = rng() * 6.283, up = rng() * 1.7 - 0.7, r = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(up)) ** 2)) * (0.43 + rng() * 0.1), sx = Math.sin(t), sz = Math.cos(t);
    const px = x + sx * r * wide, py = y + high * 0.64 + up * high * 0.31, pz = z + sz * r * wide, a2 = rng() * 6.283, ux = Math.cos(a2) * size, uz = Math.sin(a2) * size, lean = (rng() - 0.3) * size, shade = [bright.clone().multiplyScalar(0.55 + 0.35 * (up + 0.7) + rng() * 0.3)];
    pile.face([[px - ux, py, pz - uz], [px + ux, py - lean * 0.5, pz + uz], [px + sx * size, py + size * 1.1, pz + sz * size], [px + ux, py - lean * 0.5, pz + uz], [px - ux, py, pz - uz], [px + sx * size, py + size * 1.1, pz + sz * size]], shade, [sx * 0.6, 0.55, sz * 0.6]);
  }
}

/** A tuft of blades, reeds or grass, at (x, y, z): `n` of them, up to `high`, spread `out` (m). */
export function tuft(pile: Pile, rng: () => number, x: number, y: number, z: number, n: number, high: number, out: number, tone: number, wide = 0.035): void {
  const foot = new Color(tone).multiplyScalar(0.55), tip = new Color(tone).multiplyScalar(1.15);
  for (let k = 0; k < n; k++) {
    const a = rng() * 6.283, r = Math.sqrt(rng()) * out, bx = x + Math.sin(a) * r, bz = z + Math.cos(a) * r, tall = high * (0.6 + rng() * 0.45), t = rng() * 3.14, cx = Math.cos(t) * wide, cz = Math.sin(t) * wide, lx = Math.sin(a) * tall * 0.22, lz = Math.cos(a) * tall * 0.22;
    const c: [number, number, number][] = [[bx - cx, y, bz - cz], [bx + cx, y, bz + cz], [bx + lx, y + tall, bz + lz]];
    pile.face([c[0], c[1], c[2], c[1], c[0], c[2]], [foot, foot, tip], [0.1, 0.8, 0.6]);
  }
}
/** Ivy or moss hung over stone: leaves scattered where `on` lays them, each a small leaning square. */
export function ivy(pile: Pile, rng: () => number, n: number, size: number, on: () => readonly [x: number, y: number, z: number, faces: number]): void {
  for (let k = 0; k < n; k++) {
    const [x, y, z, faces] = on(), s = size * (0.6 + rng() * 0.8), a = faces + (rng() - 0.5) * 1.1, sx = Math.cos(a) * s, sz = -Math.sin(a) * s, tone = new Color(0x3f5a26).multiplyScalar(0.6 + rng() * 0.75), lift = rng() * 0.6;
    const p = (u: number, v: number): [number, number, number] => [x + sx * u + Math.sin(a) * v * lift * s, y + v * s, z + sz * u + Math.cos(a) * v * lift * s];
    pile.face([p(-0.5, 0), p(0.5, -0.1), p(0.1, 0.7), p(-0.5, 0), p(0.1, 0.7), p(-0.45, 0.6)], [tone], [Math.sin(a), 0.5, Math.cos(a)]);
  }
}
