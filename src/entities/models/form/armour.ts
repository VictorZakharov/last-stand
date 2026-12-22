// Plate armour for a body sculpted whole (form/bodyForm.ts): plates turned round a limb from a section with its own
// thickness, laps and chamfered foot, plates cut to an outline and bent round one, each a distance field a net is made
// of (so stone can be chipped and carved in it), and the bevelled bands and rivets that trim their rims, drawn as strips.
import { Attribute, Geometry, Vec3, type Node, type Vec3Tuple } from '../../../engine/api/index.ts';
import type { Shape } from '../sdf';
import { lathe } from '../shapes';
import { formSimplifier, type BodyForm, type NetOptions, type Tone } from './bodyForm';
import { creased } from './creased';
import { together } from './forged';
import { boxOf, stood, tinted, type Piece } from './pieces';

const TURN = Math.PI * 2;

/** A point of a section or an outline (m). */
export type Spot = [number, number];

/** A closed outline's signed distance, its first axis `across` times as wide: negative inside. */
function outlineField(outline: Spot[]): (x: number, y: number, across?: number) => number {
  const count = outline.length;
  const [xs, ys] = [new Float64Array(count + 1), new Float64Array(count + 1)];
  for (let i = 0; i <= count; i++) [xs[i], ys[i]] = outline[i % count];
  return (x, y, across = 1) => {
    let [least, inside] = [Infinity, false];
    for (let i = 0; i < count; i++) {
      const [ax, ay, bx, by] = [xs[i] * across, ys[i], xs[i + 1] * across, ys[i + 1]];
      const [ex, ey, px, py] = [bx - ax, by - ay, x - ax, y - ay];
      const t = Math.min(1, Math.max(0, (px * ex + py * ey) / (ex * ex + ey * ey || 1e-12)));
      const [dx, dy] = [px - ex * t, py - ey * t];
      least = Math.min(least, dx * dx + dy * dy);
      if ((ay > y) !== (by > y) && x < (ex * (y - ay)) / ey + ax) inside = !inside;
    }
    return Math.sqrt(least) * (inside ? -1 : 1);
  };
}

/** A plate turned round +y: its outer face from its foot up (how far out at its side, how high; m), its wall, how deep
 *  it is ahead and behind against its side, the part of the turn it covers (rad, from ahead towards its left), and how
 *  far its foot is drawn down at a turn. */
export interface Turned {
  face: Spot[];
  thick: number;
  ahead?: number;
  behind?: number;
  arc?: [from: number, to: number];
  fall?: (turn: number, y: number) => number;
}

/** a turn within half a turn either way of `middle` */
const about = (turn: number, middle: number): number => turn - middle - TURN * Math.round((turn - middle) / TURN);

/** The plate as a shape. A face that ends on the axis is a dome's: it's closed through it; of no thickness it's solid,
 *  a block turned to that face. */
export function turned({ face, thick, ahead = 1, behind = 1, arc, fall }: Turned): Shape {
  const wall = !thick ? [[-1, face[0][1]], [-1, face[face.length - 1][1]]] as Spot[] : face.map(([r, y], i): Spot => {
    const [before, after] = [face[Math.max(0, i - 1)], face[Math.min(face.length - 1, i + 1)]];
    const [dr, dy] = [after[0] - before[0], after[1] - before[1]];
    const long = Math.hypot(dr, dy) || 1;
    return [r - (dy / long) * thick, y + Math.min(0, (dr / long) * thick)];
  });
  const section = outlineField([...face, ...wall.reverse()]);
  const [low, high] = [Math.min(...face.map(([, y]) => y)), Math.max(...face.map(([, y]) => y))];
  const wide = Math.max(...face.map(([r]) => r)) * Math.max(1, ahead, behind);
  const [middle, half] = arc ? [(arc[0] + arc[1]) / 2, (arc[1] - arc[0]) / 2] : [0, Infinity];
  return {
    distance: (x, y, z) => {
      const out = Math.hypot(x, z);
      const share = Math.hypot(x, z / (z > 0 ? ahead : behind));
      const turn = fall || arc ? Math.atan2(x, z) : 0;
      const d = section(out, fall ? y + fall(turn, y) : y, share > 1e-6 ? out / share : 1);
      if (!arc) return d;
      return Math.max(d, (Math.abs(about(turn, middle)) - half) * Math.max(out, 0.02));
    },
    centre: [0, (low + high) / 2, 0], radius: Math.hypot(wide, (high - low) / 2 + (fall ? 0.12 : 0)),
  };
}

/** A plate cut to an outline (x, y), its face at z 0 looking to +z and its back `thick` behind, its face's edge
 *  chamfered by `bevel`, bent back at its sides round an upright column of radius `bend` (0: flat). */
export function cutPlate(outline: Spot[], thick: number, bevel: number, bend = 0): Shape {
  const edge = outlineField(outline);
  const reach = Math.max(...outline.map(([x, y]) => Math.hypot(x, y)));
  return {
    distance: (x, y, z) => {
      let [across, out] = [x, z];
      if (bend) {
        const r = Math.hypot(x, z + bend);
        [across, out] = [Math.atan2(x, z + bend) * bend, r - bend];
      }
      const a = edge(across, y);
      return Math.max(a, out, -thick - out, (a + out + bevel) * Math.SQRT1_2);
    },
    centre: [0, 0, 0], radius: reach + thick,
  };
}

/** `n` lapped lames between `bottom` and `top` as a face: each leaning out to a lip at its foot over the next one
 *  down, `r` how far out at a height, `lip` how far each lip stands proud. */
export function lapped(bottom: number, top: number, n: number, r: (y: number) => number, lip: number): Spot[] {
  const step = (top - bottom) / n;
  return Array.from({ length: n }, (_, k) => {
    const [low, high] = [bottom + k * step, bottom + (k + 1) * step];
    return [
      [r(low) + lip * 0.1, low], [r(low) + lip, low + Math.min(step * 0.2, lip * 0.75)], [r(high), high - 0.0005],
    ] as Spot[];
  }).flat();
}

/** A net of one plate, or of plates that move as one, on its joint in its joint's space: nothing in it bends. */
export function plateNet(
  material: string, on: Node, lay: () => BodyForm,
  { low, high, net, crease = 0.35, twin }: {
    low: Vec3Tuple; high: Vec3Tuple; net: NetOptions; crease?: number; twin?: Node;
  },
): Piece {
  const box = boxOf(low, high);
  return {
    in: material, on, twin, net: { box, cell: net.cell },
    make: () => {
      const mesh = lay().mesh(box, net, formSimplifier());
      mesh.deleteAttribute('skinIndex');
      mesh.deleteAttribute('skinWeight');
      return creased(mesh, crease);
    },
  };
}

/** A point of a rim: where it is, and the way out of its plate there. */
export interface Rim { at: Vec3; out: Vec3 }

/** The rim round a turned plate at (`r`, `y`) of its face, `off` proud of it, in `steps`; all the way round unless its
 *  plate has an arc. */
export function rimOf({ ahead = 1, behind = 1, arc, fall }: Turned, [r, y]: Spot, steps: number, off = 0): Rim[] {
  const [from, to] = arc ?? [0, TURN];
  return Array.from({ length: arc ? steps + 1 : steps }, (_, i) => {
    const turn = from + ((to - from) * i) / steps;
    // (its turn is a true angle, as the shape reads it, not the ellipse's own)
    const deep = Math.cos(turn) > 0 ? ahead : behind;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const k = r / Math.hypot(s, c / deep);
    const out = new Vec3(s, 0, c / (deep * deep)).normalize();
    const at = new Vec3(s * k, 0, c * k);
    // (the fall that carries this height there: the shape's rule the other way round)
    let down = 0;
    if (fall) for (let pass = 0; pass < 4; pass++) down = fall(turn, y - down);
    at.y = y - down;
    return { at: at.addScaledVector(out, off), out };
  });
}

/** The rim of a cut plate along `line` of its face, bent as it's bent, `per` steps to a side where it bends. */
export function rimAlong(line: Spot[], bend = 0, per = 1, closed = true): Rim[] {
  const ends = closed ? line.length : line.length - 1;
  const spots = Array.from({ length: ends }, (_, i) => {
    const [[ax, ay], [bx, by]] = [line[i], line[(i + 1) % line.length]];
    return Array.from({ length: per }, (__, k): Spot => [ax + ((bx - ax) * k) / per, ay + ((by - ay) * k) / per]);
  }).flat();
  if (!closed) spots.push(line[line.length - 1]);
  return spots.map(([x, y]) => {
    if (!bend) return { at: new Vec3(x, y, 0), out: new Vec3(0, 0, 1) };
    const out = new Vec3(Math.sin(x / bend), 0, Math.cos(x / bend));
    return { at: new Vec3(out.x * bend, y, out.z * bend - bend), out };
  });
}

/** A trim's metal: its flat, its rubbed bevels, and the dark at its foot. */
export interface Metal { flat: Tone; worn: Tone; deep: Tone }

/** A bevelled band along `rims`: `wide` across (or how wide at each), `high` proud of the plate, sunk `sunk` into it.
 *  Its bevels are hard edges, and so is a corner it turns at; along a curve it's smooth. `glow`: where it lies on a
 *  ramp of light (the uv's v, form/eyes.ts). */
export function band(
  rims: Rim[], wide: number | ((i: number) => number), high: number, metal: Metal,
  { closed = true, sunk = 0.006, seed = 1, glow = 0 } = {},
): Geometry {
  const count = rims.length;
  const near = (i: number): Rim => rims[closed ? (i + count) % count : Math.min(count - 1, Math.max(0, i))];
  const ways = rims.map(({ at, out }, i) => {
    const flatten = (way: Vec3): Vec3 => way.addScaledVector(out, -way.dot(out));
    const before = flatten(at.clone().sub(near(i - 1).at));
    const after = flatten(near(i + 1).at.clone().sub(at));
    const [open, last] = [before.lengthSq() < 1e-12, after.lengthSq() < 1e-12];
    const [from, to] = [(open ? after : before).clone().normalize(), (last ? before : after).clone().normalize()];
    const turning = from.angleTo(to);
    const along = from.add(to).normalize();
    const side = new Vec3().crossVectors(along, out).normalize().multiplyScalar(1 / Math.max(0.5, Math.cos(turning / 2)));
    return { side, sharp: turning > 0.4 };
  });
  const profiles = rims.map((_, i): Spot[] => {
    const across = typeof wide === 'number' ? wide : wide(i);
    const [half, bevel] = [across / 2, Math.min(across * 0.26, high * 1.1)];
    return [
      [half, -sunk], [half, high * 0.42], [half - bevel, high], [-half + bevel, high], [-half, high * 0.42], [-half, -sunk],
    ];
  });
  const tones = [metal.deep, metal.worn, metal.flat, metal.worn, metal.deep];
  const [positions, colours, index]: number[][] = [[], [], []];
  const point = (i: number, [aside, up]: Spot): Vec3 => {
    const { at, out } = near(i);
    return at.clone().addScaledVector(ways[(i + count) % count].side, aside).addScaledVector(out, up);
  };
  const spans = closed ? count : count - 1;
  tones.forEach((tone, face) => {
    let row = -1;
    for (let i = 0; i < spans; i++) {
      const next = (i + 1) % count;
      const push = (k: number): number => {
        // (rubbed unevenly along it)
        const rub = 0.84 + 0.3 * Math.abs(Math.sin((k * 2.399 + seed) * (1.3 + face * 0.21)));
        for (const spot of [profiles[k][face], profiles[k][face + 1]]) {
          positions.push(...point(k, spot).toArray());
          colours.push(...tone.map((share) => share * rub));
        }
        return positions.length / 3 - 2;
      };
      if (row < 0 || ways[i].sharp) row = push(i);
      const far = push(next);
      index.push(row, far, row + 1, row + 1, far, far + 1);
      row = far;
    }
  });
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new Attribute(new Float32Array(colours), 3));
  const lit = Float32Array.from({ length: (positions.length / 3) * 2 }, (_, k) => (k % 2 ? glow : 0));
  geometry.setAttribute('uv', new Attribute(lit, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A rivet at every `every`th of `rims` from the first past `from`, of radius `r`, `off` proud of the rim. */
export function studs(rims: Rim[], every: number, r: number, metal: Metal, { from = 0, off = 0 } = {}): Geometry {
  const heads: Geometry[] = [];
  for (let i = from; i < rims.length; i += every) {
    const { at, out } = rims[i];
    heads.push(stood(
      tinted(lathe([[r, -r * 0.3], [r * 0.82, r * 0.5], [0.0005, r * 0.8]], 7), metal.worn),
      at.clone().addScaledVector(out, off).toArray() as Vec3Tuple, out.toArray() as Vec3Tuple,
    ));
  }
  return together(heads);
}
