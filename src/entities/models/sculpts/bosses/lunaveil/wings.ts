// One side's wings, each a fan from its shoulder: u runs out to the fringe, v from the leading edge to the trailing
// one, as their map is painted (core/moonWing.ts). Cupped, ribbed over the veins, frayed at the fringe, and skinned to
// the wing's two joints, so it bends as it beats. In the root's space with every joint at rest.
import { floats, Geometry, Vec3 } from '../../../../../engine/api/index.ts';
import { EYES, VEINS, WING_MAP } from '../../../../../core/moonWing';

/** where each wing bends, and the streamer's two joints, from the wing's shoulder (the left's) */
export const BENDS = {
  fore: [1.32, 0.3, 0.12], hind: [0.72, -0.62, -0.5], trail: [0.74, -1.1, -1.0], end: [0.98, -1.62, -1.5],
} as const;

const pi = Math.PI;
const ease = (from: number, to: number, x: number): number => {
  const k = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** a wing's outline: the turn from its leading edge to its trailing one (rad, up from straight out), how far it reaches
 *  at each share of that turn (m), how much its leading edge arches, how far it's laid back from upright (rad), its
 *  cup (m) and its grid */
const SHAPES = {
  fore: {
    turn: [0.66, -0.52], arch: 0.2, laid: 0.72, cup: 0.24, grid: [22, 54],
    reach: [[0, 2.72], [0.05, 2.98], [0.13, 2.86], [0.3, 2.42], [0.55, 2.2], [0.8, 2.02], [1, 1.5]],
  },
  hind: {
    turn: [0.02, -1.72], arch: 0.1, laid: 0.6, cup: 0.2, grid: [20, 48],
    reach: [[0, 1.62], [0.18, 1.86], [0.4, 1.83], [0.6, 1.72], [0.72, 1.8], [0.84, 1.42], [1, 0.72]],
  },
} as const;
type Side = keyof typeof SHAPES;

/** How far the wing reaches at `v`, smoothly through its outline's points. */
function reachAt(points: readonly (readonly [number, number])[], v: number): number {
  let k = 0;
  while (k < points.length - 2 && v > points[k + 1][0]) k++;
  const [[from, near], [to, far]] = [points[k], points[k + 1]];
  return near + (far - near) * ease(0, 1, (v - from) / (to - from));
}

/** A point of the wing from its shoulder (the left's). */
function pointOf(side: Side, u: number, v: number, out: Vec3): Vec3 {
  const { turn, arch, laid, cup, reach } = SHAPES[side];
  const at = v * VEINS[side];
  const ridge = Math.abs(((at % 1) + 1) % 1 - 0.5) * 2;
  const frayed = 0.55 * Math.sin(v * 211) + 0.45 * Math.sin(v * 487 + 1.3);
  const fringe = u ** 7 * (0.05 * (0.5 - ridge) + 0.022 * frayed);
  const far = u * reachAt(reach, v) + fringe * 2;
  const angle = turn[0] + (turn[1] - turn[0]) * v + arch * Math.sin(pi * u) * (1 - v) ** 2;
  const y = far * Math.sin(angle);
  // (cupped along its length and across it, the tip curling back; a rib stands over each vein)
  const cupped = cup * Math.sin(pi * Math.min(1, u * 1.05)) * Math.sin(pi * (0.12 + 0.76 * v))
    - 0.3 * u ** 3 + 0.022 * ridge * ease(0.05, 0.3, u) - 0.07 * u ** 5 * (0.5 - ridge);
  return out.set(far * Math.cos(angle), y * Math.cos(laid) - cupped * Math.sin(laid),
    y * Math.sin(laid) + cupped * Math.cos(laid));
}

/** Where the painted eye of a wing lies from its shoulder, and the way that part of the wing faces (the left's). */
export function eyeOn(side: Side): { at: Vec3; out: Vec3 } {
  const { u, v } = EYES[side], step = 0.02;
  const at = pointOf(side, u, v, new Vec3());
  const along = pointOf(side, u + step, v, new Vec3()).sub(at), down = pointOf(side, u, v + step, new Vec3()).sub(at);
  const out = down.cross(along).normalize();
  return { at, out: out.z < 0 ? out.negate() : out };
}

/** Sheets of a grid each, their points put by `put`, all on one map and one skin. */
class Membrane {
  private readonly at: number[] = [];
  private readonly map: number[] = [];
  private readonly bones: number[] = [];
  private readonly weights: number[] = [];
  private readonly faces: number[] = [];

  /** `skin`: how far along the chain of joints a point hangs, `first` the chain's first joint */
  sheet(
    [wide, high]: readonly [number, number], box: readonly [number, number, number, number], first: number,
    put: (u: number, v: number) => { at: Vec3; along: number },
  ): void {
    const base = this.at.length / 3;
    for (let i = 0; i <= wide; i++) {
      for (let j = 0; j <= high; j++) {
        const u = i / wide, v = j / high;
        const { at, along } = put(u, v);
        const joint = Math.min(Math.floor(along), 3), share = Math.min(1, along - joint);
        this.at.push(at.x, at.y, at.z);
        this.map.push(box[0] + u * box[2], 1 - box[1] - v * box[3]);
        this.bones.push(first + joint, first + joint + (share > 0 ? 1 : 0), 0, 0);
        this.weights.push(1 - share, share, 0, 0);
      }
    }
    for (let i = 0; i < wide; i++) {
      for (let j = 0; j < high; j++) {
        const a = base + i * (high + 1) + j, b = a + high + 1;
        this.faces.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }

  geometry(s: number, shoulder: Vec3): Geometry {
    const g = new Geometry();
    for (let i = 0; i < this.at.length; i += 3) {
      this.at[i] = this.at[i] * s + shoulder.x;
      this.at[i + 1] += shoulder.y;
      this.at[i + 2] += shoulder.z;
    }
    if (s < 0) for (let i = 0; i < this.faces.length; i += 3) this.faces.splice(i + 1, 2, this.faces[i + 2], this.faces[i + 1]);
    g.setAttribute('position', floats(this.at, 3));
    g.setAttribute('uv', floats(this.map, 2));
    g.setIndex(this.faces);
    g.computeVertexNormals();
    g.setAttribute('skinIndex', floats(this.bones, 4));
    g.setAttribute('skinWeight', floats(this.weights, 4));
    return g;
  }
}

/** The forewing of side `s`, its shoulder at `shoulder`, on the joints [wing, tip]. */
export function forewing(s: number, shoulder: Vec3): Geometry {
  const cloth = new Membrane();
  cloth.sheet(SHAPES.fore.grid, WING_MAP.fore, 0, (u, v) => ({
    at: pointOf('fore', u, v, new Vec3()), along: ease(0.28, 0.72, u),
  }));
  return cloth.geometry(s, shoulder);
}

/** The hindwing and its streamer, on the joints [wing, tip, streamer, its end]. */
export function hindwing(s: number, shoulder: Vec3): Geometry {
  const cloth = new Membrane();
  cloth.sheet(SHAPES.hind.grid, WING_MAP.hind, 0, (u, v) => ({
    at: pointOf('hind', u, v, new Vec3()), along: ease(0.3, 0.8, u),
  }));
  // (rooted inside the wing where its outline draws out, then away behind her, turning over as it goes)
  const from = pointOf('hind', 0.8, 0.72, new Vec3());
  const line = [from, new Vec3(...BENDS.trail), new Vec3(...BENDS.end), new Vec3(1.3, -2.05, -2.12)];
  const curve = (t: number): Vec3 => {
    const k = Math.min(2, Math.floor(t * 3)), f = t * 3 - k;
    const [a, b, c, d] = [line[Math.max(0, k - 1)], line[k], line[k + 1], line[Math.min(3, k + 2)]];
    const mix = (x: 'x' | 'y' | 'z'): number => 0.5 * (2 * b[x] + (c[x] - a[x]) * f
      + (2 * a[x] - 5 * b[x] + 4 * c[x] - d[x]) * f * f + (3 * b[x] - a[x] - 3 * c[x] + d[x]) * f ** 3);
    return new Vec3(mix('x'), mix('y'), mix('z'));
  };
  cloth.sheet([26, 4], WING_MAP.trail, 1, (u, v) => {
    const at = curve(u);
    const half = 0.21 - 0.1 * ease(0.05, 0.55, u) + 0.12 * Math.sin(pi * ease(0.6, 1, u)) - 0.05 * ease(0.92, 1, u);
    const over = 0.15 + 0.45 * u, off = (v - 0.5) * 2;
    at.x += off * half * Math.cos(over);
    at.y += off * half * Math.sin(over) + 0.05 * (1 - off * off);
    return { at, along: Math.min(2, Math.max(0, u * 3 - 0.35)) };
  });
  return cloth.geometry(s, shoulder);
}
