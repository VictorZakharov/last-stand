// The great stair's measures and its sweeping flights' line (data/castleKeep.ts `STAIR`, `SWEEP`): a point along one, how high
// its steps' edges are there, and a surface or a moulding carried along it. In the keep's frame, for the east side.
import { Attribute, Geometry, Node, Vec3, type Material } from '../../engine/api/index.ts';
import { STAIR, SWEEP, UPPER } from '../../data/castleKeep';
import { STRING } from './balustrade';
import { add } from './kit';

/** a step's rise, and the landing's height (m) */
export const RISE = UPPER.top / (STAIR.steps + SWEEP.steps);
export const LANDING = STAIR.steps * RISE;
/** the great flight's foot (z) */
export const FOOT = STAIR.head + STAIR.steps * STAIR.run;

/** a sweeping flight's line: its quarter turn's length, all of it, and a step's share of it (m) */
export const TURN = (SWEEP.r * Math.PI) / 2;
export const LONG = TURN + UPPER.north - SWEEP.z;
export const TREAD = LONG / SWEEP.steps;
/** the middle of the balustrades, from the hall's middle on the flight and from the turn's on the sweep (m) */
export const EDGE = STAIR.half + 0.17;
export const INNER = SWEEP.inner - STRING.thick / 2;

/** The point `along` a sweeping flight's line, `from` the turn's middle (m), on the floor. */
export function onSweep(along: number, from: number): Vec3 {
  if (along > TURN) return new Vec3(SWEEP.x + from, 0, SWEEP.z + along - TURN);
  const angle = along / SWEEP.r;
  return new Vec3(SWEEP.x + from * Math.sin(angle), 0, SWEEP.z - from * Math.cos(angle));
}
/** how high the steps' edges are `along` a sweeping flight */
export const sweepEdge = (along: number): number => LANDING + RISE * Math.min(SWEEP.steps, along / TREAD + 1);

/** A surface between two lines of points, its stones laid by its length, facing `way`. */
export function ribbon(one: readonly Vec3[], other: readonly Vec3[], way: Vec3): Geometry {
  const n = one.length;
  const [position, uv, index]: [number[], number[], number[]] = [[], [], []];
  let run = 0;
  for (let k = 0; k < n; k++) {
    if (k) run += one[k].distanceTo(one[k - 1]);
    position.push(...one[k].toArray(), ...other[k].toArray());
    uv.push(run * 0.5, one[k].y * 0.5, run * 0.5, one[k].y * 0.5 + one[k].distanceTo(other[k]) * 0.5);
  }
  const middle = n >> 1;
  const facing = one[middle].clone().sub(one[middle - 1]).cross(other[middle].clone().sub(one[middle])).dot(way) > 0;
  for (let k = 0; k + 1 < n; k++) {
    const [a, b, c, d] = [k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 3];
    index.push(...(facing ? [a, b, d, a, d, c] : [a, d, b, a, c, d]));
  }
  const geometry = new Geometry();
  geometry.setAttribute('position', new Attribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new Attribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** A moulding run `up` over the sweep's inner edge: its section (across, up) carried along the flight. */
export function moulded(parent: Node, side: number, section: readonly (readonly [number, number])[], up: number, material: Material): void {
  const steps = 26;
  const line = ([across, high]: readonly [number, number]): Vec3[] => Array.from({ length: steps + 1 }, (_, k) => {
    const along = (k / steps) * LONG;
    const p = onSweep(along, INNER + across);
    return new Vec3(p.x * side, sweepEdge(along) + up + high, p.z);
  });
  const middle = onSweep(TURN / 2, 1).sub(onSweep(TURN / 2, 0));
  section.forEach((from, k) => {
    const to = section[(k + 1) % section.length];
    // (out of the section: across it by its edge's turned-over way)
    const [ox, oy] = [to[1] - from[1], from[0] - to[0]];
    const sign = ox * ((from[0] + to[0]) / 2) + oy * ((from[1] + to[1]) / 2 - section.reduce((sum, p) => sum + p[1], 0) / section.length) < 0 ? -1 : 1;
    add(parent, ribbon(line(from), line(to), new Vec3(side * middle.x * ox * sign, oy * sign, middle.z * ox * sign)), material);
  });
}
