// Lunaveil's fur: many slim tufts, each dark at its root and pale at its tip, bent over by its own weight. They share
// their corners and lean their normals to the coat's, so the light runs over them as over one soft body.
import { Color, floats, Geometry, Vec3 } from '../../../../../engine/api/index.ts';

/** a tuft's rings along it (shares), its tip past the last */
const RINGS = [0, 0.4, 0.74];
const SIDES = 3;

export interface Tuft {
  at: Vec3;
  /** the way it grows, and the coat's own normal under it */
  way: Vec3;
  out?: Vec3;
  long: number;
  wide: number;
  /** how far its tip sinks (a share of its length) */
  droop?: number;
  root: number;
  tip: number;
}

export class Fur {
  private readonly at: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];
  private readonly faces: number[] = [];

  add({ at, way, out = way, long, wide, droop = 0.3, root, tip }: Tuft): this {
    const along = way.clone().normalize(), coat = out.clone().normalize();
    const side = new Vec3(0, 1, 0).cross(along);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    const over = along.clone().cross(side);
    const from = new Color(root), to = new Color(tip), shade = new Color();
    const base = this.at.length / 3;
    const centre = (t: number): Vec3 => at.clone().addScaledVector(along, long * t).add(new Vec3(0, -droop * long * t * t, 0));
    const point = (p: Vec3, normal: Vec3, t: number): void => {
      shade.copy(from).lerp(to, t ** 0.8);
      normal.normalize();
      this.at.push(p.x, p.y, p.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.colours.push(shade.r, shade.g, shade.b);
    };
    for (const t of RINGS) {
      const middle = centre(t), r = wide * (1 - t) ** 0.6 * (t ? 1 : 0.8);
      for (let k = 0; k < SIDES; k++) {
        const a = (k / SIDES) * Math.PI * 2;
        const off = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(over, Math.sin(a));
        point(middle.clone().addScaledVector(off, r), off.addScaledVector(coat, 0.42), t);
      }
    }
    point(centre(1), along.clone().addScaledVector(coat, 0.3), 1);
    for (let ring = 0; ring < RINGS.length; ring++) {
      for (let k = 0; k < SIDES; k++) {
        const a = base + ring * SIDES + k, b = base + ring * SIDES + (k + 1) % SIDES;
        if (ring === RINGS.length - 1) this.faces.push(a, b, base + RINGS.length * SIDES);
        else this.faces.push(a, b, a + SIDES, a + SIDES, b, b + SIDES);
      }
    }
    return this;
  }

  /** `count` tufts spread evenly over an ellipsoid, each made by `grow` from its place, its normal and its number (none
   *  where it gives none). */
  coat(count: number, middle: Vec3, size: Vec3, grow: (at: Vec3, out: Vec3, i: number) => Omit<Tuft, 'at' | 'out'> | null): this {
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * i + 1) / count, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      const at = new Vec3(r * Math.cos(a), y, r * Math.sin(a));
      const out = new Vec3(at.x / size.x, at.y / size.y, at.z / size.z).normalize();
      const place = at.multiply(size).add(middle);
      const tuft = grow(place, out, i);
      if (tuft) this.add({ at: place, out, ...tuft });
    }
    return this;
  }

  geometry(): Geometry {
    const g = new Geometry();
    g.setAttribute('position', floats(this.at, 3));
    g.setAttribute('normal', floats(this.normals, 3));
    g.setAttribute('color', floats(this.colours, 3));
    g.setAttribute('uv', floats(new Float32Array(this.at.length / 3 * 2), 2));
    g.setIndex(this.faces);
    return g;
  }
}
