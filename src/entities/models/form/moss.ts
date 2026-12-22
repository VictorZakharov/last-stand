// Moss on a creature sculpted whole: sprigs grown out of a mossy net, so its outline is soft and its light broken up,
// and strands of it hanging (a beard, off a forearm, under a hump). Each blade two triangles, its normal
// mostly the surface's, so a carpet of them shades as one soft lump (and leant up a little: those under a hump read black).
import { Attribute, Geometry, Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { mulberry } from '../../../util';
import type { Tone } from './bodyForm';

export interface Sprigs {
  count: number;
  /** a blade's length and width at its root (m), each blade's own between half and one and a half of it */
  long: number;
  wide: number;
  /** how far it stands off the surface: 0 lying down it, 1 straight out */
  stand?: number;
  root: Tone;
  tips: Tone[];
  seed: number;
}

const _a = new Vec3();
const _b = new Vec3();
const _c = new Vec3();

/** Sprigs grown all over `ground` (a net, indexed or not), more where it's larger, skinned as it is. */
export function sprigs(ground: Geometry, { count, long, wide, stand = 0.45, root, tips, seed }: Sprigs): Geometry {
  const random = mulberry(seed);
  const { position, normal, skinIndex, skinWeight } = ground.attributes;
  const corners = ground.index ? ground.index.array : Array.from({ length: position.count }, (_, i) => i);
  const areas: number[] = [];
  let whole = 0;
  for (let t = 0; t < corners.length; t += 3) {
    _a.fromBufferAttribute(position, corners[t]);
    _b.fromBufferAttribute(position, corners[t + 1]).sub(_a);
    _c.fromBufferAttribute(position, corners[t + 2]).sub(_a);
    whole += _b.cross(_c).length() / 2;
    areas.push(whole);
  }
  const blades = new Blades(count, !!skinIndex);
  const at = new Vec3();
  const out = new Vec3();
  let face = 0;
  // (in steps of even area, so none crowd)
  for (let i = 0; i < count; i++) {
    const goal = ((i + random()) / count) * whole;
    while (areas[face] < goal) face++;
    const [ia, ib, ic] = [corners[face * 3], corners[face * 3 + 1], corners[face * 3 + 2]];
    let [u, v] = [random(), random()];
    if (u + v > 1) [u, v] = [1 - u, 1 - v];
    const blend = (attribute: Attribute, into: Vec3): Vec3 => into.set(0, 0, 0)
      .addScaledVector(_a.fromBufferAttribute(attribute, ia), 1 - u - v)
      .addScaledVector(_a.fromBufferAttribute(attribute, ib), u).addScaledVector(_a.fromBufferAttribute(attribute, ic), v);
    blend(position as Attribute, at);
    blend(normal as Attribute, out).normalize();
    // down the slope and a little aside, stood off the surface
    const way = new Vec3((random() - 0.5) * 1.3, -0.55, (random() - 0.5) * 1.3).addScaledVector(out, 0);
    way.addScaledVector(out, -way.dot(out)).normalize().multiplyScalar(1 - stand).addScaledVector(out, stand).normalize();
    const size = 0.5 + random();
    const tip = tips[Math.floor(random() * tips.length)];
    blades.lay(at.addScaledVector(out, -long * 0.08), way, out, long * size, wide * size, root, tip);
    if (skinIndex) blades.skin(skinIndex as Attribute, skinWeight as Attribute, ia);
  }
  return blades.done();
}

/** Blades of two triangles, bent across their middle. */
class Blades {
  private readonly positions: Float32Array;
  private readonly normals: Float32Array;
  private readonly colours: Float32Array;
  private readonly bones: Float32Array | null;
  private readonly shares: Float32Array | null;
  private readonly index: number[] = [];
  private at = 0;

  constructor(count: number, skinned: boolean) {
    this.positions = new Float32Array(count * 12);
    this.normals = new Float32Array(count * 12);
    this.colours = new Float32Array(count * 12);
    this.bones = skinned ? new Float32Array(count * 16) : null;
    this.shares = skinned ? new Float32Array(count * 16) : null;
  }

  lay(from: Vec3, way: Vec3, out: Vec3, long: number, wide: number, root: Tone, tip: Tone): void {
    const side = new Vec3().crossVectors(way, out).normalize();
    const middle = from.clone().addScaledVector(way, long * 0.38).addScaledVector(out, long * 0.06);
    const end = from.clone().addScaledVector(way, long).addScaledVector(out, -long * 0.12);
    end.y -= long * 0.12;
    const points: [Vec3, number, number][] = [[from, 0, 0], [middle, -0.5, 0.45], [middle, 0.5, 0.45], [end, 0, 1]];
    points.forEach(([point, aside, up], k) => {
      const i = (this.at + k) * 3;
      point.clone().addScaledVector(side, aside * wide).toArray(this.positions, i);
      _b.copy(out).addScaledVector(side, aside * 0.7).addScaledVector(way, 0.2);
      _b.y += 0.35;
      _b.normalize().toArray(this.normals, i);
      for (let axis = 0; axis < 3; axis++) this.colours[i + axis] = root[axis] + (tip[axis] - root[axis]) * up;
    });
    const a = this.at;
    this.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    this.at += 4;
  }

  skin(skinIndex: Attribute, skinWeight: Attribute, from: number): void {
    for (let k = this.at - 4; k < this.at; k++) {
      for (let j = 0; j < 4; j++) {
        this.bones![k * 4 + j] = skinIndex.getComponent(from, j);
        this.shares![k * 4 + j] = skinWeight.getComponent(from, j);
      }
    }
  }

  done(): Geometry {
    const geometry = new Geometry();
    geometry.setAttribute('position', new Attribute(this.positions, 3));
    geometry.setAttribute('normal', new Attribute(this.normals, 3));
    geometry.setAttribute('color', new Attribute(this.colours, 3));
    geometry.setAttribute('uv', new Attribute(new Float32Array(this.at * 2), 2));
    if (this.bones) {
      geometry.setAttribute('skinIndex', new Attribute(this.bones, 4));
      geometry.setAttribute('skinWeight', new Attribute(this.shares!, 4));
    }
    geometry.setIndex(this.index);
    return geometry;
  }
}

/** A hanging strand: where it hangs from (m), how long, and which way its face looks. */
export interface Strand { from: Vec3Tuple; long: number; out: Vec3Tuple; wide?: number }

/** Strands of moss hanging straight down: a stem feathered with leaflets either side, thinning to its tip. */
export function mossStrands(strands: Strand[], root: Tone, tips: Tone[], seed: number, step = 0.022): Geometry {
  const random = mulberry(seed);
  const pairs = strands.map(({ long }) => Math.max(3, Math.round(long / step)));
  const blades = new Blades(pairs.reduce((sum, n) => sum + n * 2 + 1, 0), false);
  strands.forEach(({ from, long, out, wide = 0.05 }, s) => {
    const face = new Vec3(...out).normalize();
    const side = new Vec3(0, 1, 0).cross(face).normalize();
    const tip = tips[Math.floor(random() * tips.length)];
    const sway = (random() - 0.5) * 0.25;
    const at = (t: number): Vec3 => new Vec3(...from).addScaledVector(side, sway * long * t * t).add(new Vec3(0, -long * t, 0));
    blades.lay(at(0), new Vec3(sway * side.x, -1, sway * side.z).normalize(), face, long, wide * 0.4, root, tip);
    for (let k = 0; k < pairs[s]; k++) {
      const t = (k + 0.3) / (pairs[s] + 0.6);
      for (const hand of [-1, 1]) {
        const way = new Vec3(0, -1, 0).addScaledVector(side, hand * (0.75 + random() * 0.4)).addScaledVector(face, (random() - 0.3) * 0.5);
        const shade = tips[Math.floor(random() * tips.length)];
        blades.lay(at(t), way.normalize(), face, wide * (1.15 - t * 0.75) * (0.8 + random() * 0.4), wide * 0.42, root, shade);
      }
    }
  });
  return blades.done();
}
