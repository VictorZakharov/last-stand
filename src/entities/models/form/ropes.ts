// What binds and carries: a rope laid of strands wound round one another, a strap of leather with its thickness along
// any line, and a band of iron or hide swept round any loop.
import { CatmullRom3, Vec3, type Geometry } from '../../../engine/api/index.ts';
import { taperTube } from '../shapes';
import type { Tone } from './bodyForm';
import { flat } from './drawn';
import { together } from './forged';
import { tinted } from './pieces';

const TURN = Math.PI * 2;

/** How a rope is laid: its strands, how many of its radii they go once round in, their sides and steps a turn. */
export interface Laid { strands?: number; lay?: number; sides?: number; steps?: number }

/** A rope along `points`, `r` thick (m), its strands wound round one another: each a tone of its own, a little
 *  apart. */
export function rope(points: Vec3[], r: number, tone: Tone, look: Laid = {}): Geometry {
  const { strands = 2, lay = 7, sides = 5, steps: perTurn = 6 } = look;
  const curve = new CatmullRom3(points);
  const turns = curve.getLength() / (r * lay);
  const steps = Math.max(4, Math.round(turns * perTurn));
  const { normals, binormals } = curve.computeFrenetFrames(steps, false);
  const thick = strands > 2 ? 0.52 : 0.6;
  return together(Array.from({ length: strands }, (_, k) => {
    const line = Array.from({ length: steps + 1 }, (__, i) => {
      const round = (k / strands + (i / steps) * turns) * TURN;
      return curve.getPointAt(i / steps, new Vec3()).addScaledVector(
        normals[i], Math.cos(round) * r * (1 - thick) * 1.15
      )
        .addScaledVector(binormals[i], Math.sin(round) * r * (1 - thick) * 1.15);
    });
    return tinted(
      taperTube(line, () => r * thick, steps, sides), tone.map((share) => share * (k % 2 ? 0.82 : 1.05)) as Tone
    );
  }));
}

/** A strap along `points`, `wide` across and `thick` through (m), its outer side turned `out` at each point: its edges
 *  in `edge`. */
export function strap(
  points: Vec3[], out: (at: Vec3, i: number) => Vec3, wide: number, thick: number, tone: Tone, edge: Tone
): Geometry {
  const rows = points.map((at, i) => {
    const way = (points[i + 1] ?? at).clone().sub(points[i - 1] ?? at).normalize();
    const up = out(at, i).clone();
    up.addScaledVector(way, -up.dot(way)).normalize();
    const across = new Vec3().crossVectors(up, way).normalize().multiplyScalar(wide / 2);
    const lift = up.multiplyScalar(thick);
    return {
      left: at.clone().add(across), right: at.clone().sub(across),
      leftUp: at.clone().addScaledVector(across, 0.9).add(lift),
      rightUp: at.clone().addScaledVector(across, -0.9).add(lift),
    };
  });
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): Vec3[] => [a, b, c, c, b, d].map((point) => point.clone());
  const [top, sides]: Vec3[][] = [[], []];
  rows.slice(1).forEach((next, i) => {
    const row = rows[i];
    top.push(...quad(row.rightUp, next.rightUp, row.leftUp, next.leftUp));
    sides.push(
      ...quad(row.leftUp, next.leftUp, row.left, next.left), ...quad(row.right, next.right, row.rightUp, next.rightUp)
    );
    sides.push(...quad(row.left, next.left, row.right, next.right));
  });
  return together([flat(top, tone, 1), flat(sides, edge, 1)]);
}

/** A band swept round a closed `loop` (counter-clockwise from above, its last point beside its first): `profile` its
 *  section from its foot up, each point how far out of the loop and how high it is (m), and each face's tone. */
export function hoop(loop: Vec3[], profile: [number, number][], tone: (face: number) => Tone): Geometry {
  const out = loop.map((_, i) => {
    const [before, after] = [loop[(i + loop.length - 1) % loop.length], loop[(i + 1) % loop.length]];
    const way = after.clone().sub(before).normalize();
    return new Vec3(-way.z, 0, way.x);
  });
  const point = (i: number, k: number): Vec3 => {
    const at = i % loop.length;
    return loop[at].clone().addScaledVector(out[at], profile[k][0]).add(new Vec3(0, profile[k][1], 0));
  };
  return together(profile.slice(1).map((_, k) => flat(loop.flatMap((__, i) => {
    const [a, b, c, d] = [point(i, k), point(i + 1, k), point(i, k + 1), point(i + 1, k + 1)];
    return [a, b, c, c, b.clone(), d];
  }), tone(k), 1)));
}
