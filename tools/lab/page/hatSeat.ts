// How a hat sits on the head under it, read as he's drawn in the plane of
// its brim's inner edge: how much air is between
// that edge and his skin and hair, all round it, how high it goes over his eyes in front, and how far the top of his
// head is under the crown's. A hat cut for another head perched on the top of this one (`lab folkheads`).
import { Mesh, Vec3 } from './sceneApi.ts';
import type { Node } from './sceneApi.ts';

/** how far off the brim's plane his head still counts as at it, and how far round from a point of its edge (m, rad) */
const NEAR = 0.006, ROUND = Math.PI / 20;
/** how near the hat's middle the crown's top and his head's are read (m) */
const MIDDLE = 0.02;

/** A hat on a head: the joint both are on; its brim, whose surface begins with its inner edge's `edge` points; its
 *  crown, turned from a profile of `rings` points; the band round the crown, laid in rows of `turn` points; and his
 *  skin, his hair and his eyes. */
export interface Hatted {
  joint: Node; brim: Mesh; edge: number; crown: Mesh; rings: number; band: Mesh; turn: number;
  skin: Mesh[]; hair: Mesh[]; eyes: Mesh[];
}

/** What was read (m): the edge's height over his eyes in front; how far his skin comes out over the brim, where it's
 *  seen (none: it's all under the felt), and where (degrees round from the front, to his left, and the point, in the
 *  joint's frame); the most air between the edge and his skin or hair; and the room over his head. */
export interface Seat { overEyes: number; through: number; at: number; point: Vec3 | null; air: number; room: number }

/** Every point `meshes` are drawn through, in `joint`'s frame; `asLaid`: each once, in the order they were laid. */
function pointsOf(meshes: Mesh[], joint: Node, asLaid = false): Vec3[] {
  const points: Vec3[] = [];
  for (const mesh of meshes) {
    const into = joint.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
    const { attributes: { position } } = mesh.geometry, index = asLaid ? null : mesh.geometry.index;
    for (let at = 0; at < (index ?? position).count; at++) {
      // (as his bones have it: his skin on his own body is told in the body's frame)
      points.push(mesh.getVertexPosition(index ? index.getX(at) : at, new Vec3()).applyMatrix4(into));
    }
  }
  return points;
}

/** The brim's inner edge: its points, their middle, and which way is up out of its plane. */
function edgeOf({ joint, brim, edge }: Hatted): { points: Vec3[]; middle: Vec3; up: Vec3 } {
  const into = joint.matrixWorld.clone().invert().multiply(brim.matrixWorld);
  const points = Array.from({ length: edge }, (_, at) =>
    new Vec3().fromBufferAttribute(brim.geometry.attributes.position, at).applyMatrix4(into));
  const middle = points.reduce((sum, point) => sum.addScaledVector(point, 1 / edge), new Vec3());
  const quarter = Math.floor(edge / 4),
    [ahead, aside] = [points[0], points[quarter]].map(point => point.clone().sub(middle));
  return { points, middle, up: new Vec3().crossVectors(ahead, aside).normalize() };
}

/** How far out from `middle` the farthest of `points` is, towards `out` in the plane they're at. */
function reach(points: Vec3[], out: Vec3): number {
  const least = Math.cos(ROUND);
  return points.reduce((most, point) => {
    const far = point.length();
    return point.dot(out) > least * far ? Math.max(most, far) : most;
  }, 0);
}

/** A point told from the edge's middle: how far up out of its plane, how far out along it, and which way. */
interface Told { up: number; out: number; way: Vec3 }

function told(point: Vec3, middle: Vec3, up: Vec3): Told {
  const way = point.clone().sub(middle), over = way.dot(up);
  way.addScaledVector(up, -over);
  const out = way.length();
  return { up: over, out, way: way.divideScalar(out || 1) };
}

/** The most `what` of a run of points where its `by` is `at`; null where none of it is. */
function along(run: Told[], by: 'up' | 'out', at: number, what: 'up' | 'out'): number | null {
  let most: number | null = null;
  for (let next = 1; next < run.length; next++) {
    const [from, to] = [run[next - 1], run[next]];
    if (at < from[by] || at > to[by]) continue;
    const here = from[what] + ((to[what] - from[what]) * (at - from[by])) / (to[by] - from[by] || 1);
    most = Math.max(most ?? here, here);
  }
  return most;
}

/** Which of `runs` goes out the way `way` does. */
function nearest(runs: Told[][], way: Vec3): number {
  const turned = runs.map(([first]) => first.way.dot(way));
  return turned.indexOf(Math.max(...turned));
}

/** The points of a surface laid in rows of `around`, a run up it for each of a row's points. */
function runsOf(points: Told[], around: number): Told[][] {
  return Array.from({ length: around }, (_, by) => points.filter((_point, at) => at % around === by));
}

/** How far `bare`, his skin, comes out over the brim, and which of the edge's points that's by. Past the edge but under
 *  the brim, or inside the crown or its band, which are wider than the edge behind, it's hidden: read as through it,
 *  Odo's hat failed with nothing to be seen. */
function overBrim(
  hatted: Hatted,
  bare: Vec3[],
  middle: Vec3,
  up: Vec3
): { most: number; by: number; worst: Vec3 | null } {
  const { joint, brim, edge, crown, rings, band, turn } = hatted;
  const toldOf = (mesh: Mesh): Told[] => pointsOf([mesh], joint, true).map((point) => told(point, middle, up));
  const felt = toldOf(brim), columns = runsOf(felt, edge), wall = toldOf(crown), silk = runsOf(toldOf(band), turn);
  const profiles = Array.from({ length: wall.length / rings }, (_, by) => wall.slice(by * rings, (by + 1) * rings));
  const lowest = Math.min(...felt.map((point) => point.up));
  let most = 0, by = 0, worst: Vec3 | null = null;
  for (const point of bare) {
    const own = told(point, middle, up);
    if (own.up < lowest) continue;
    const column = nearest(columns, own.way), high = along(columns[column], 'out', own.out, 'up');
    if (high === null || own.up - high <= most) continue;
    const walls = [profiles, silk].map((runs) => {
      const run = runs[nearest(runs, own.way)];
      // (what's between the brim and a wall's foot is hidden by the wall as well)
      return along(run, 'up', Math.max(own.up, run[0].up), 'out') ?? 0;
    });
    if (own.out > Math.max(...walls)) [most, by, worst] = [own.up - high, column, point];
  }
  return { most, by, worst };
}

/** Measure the fit of the hat against the rendered head. */
export function hatSeat(hatted: Hatted): Seat {
  const { joint } = hatted;
  joint.updateWorldMatrix(true, true);
  const { points, middle, up } = edgeOf(hatted), own = new Vec3();
  // (each of his points from the edge's middle, those at its plane alone, laid flat on it)
  const at = (all: Vec3[]): Vec3[] => all
    .map((point) => own.copy(point).sub(middle).clone())
    .filter((point) => Math.abs(point.dot(up)) < NEAR)
    .map((point) => point.addScaledVector(up, -point.dot(up)));
  const bare = pointsOf(hatted.skin, joint), skin = at(bare), head = [...skin, ...at(pointsOf(hatted.hair, joint))];
  const airs: number[] = [];
  for (const point of points) {
    const from = point.clone().sub(middle), far = from.length(), out = from.divideScalar(far);
    airs.push(far - reach(head, out));
  }
  const top = (all: Vec3[], pick: (...heights: number[]) => number): number => pick(...all
    .map((point) => own.copy(point).sub(middle).clone())
    .filter((point) => point.dot(up) > 0 && point.clone().addScaledVector(up, -point.dot(up)).length() < MIDDLE)
    .map((point) => point.dot(up)));
  const over = overBrim(hatted, bare, middle, up);
  const eyes = pointsOf(hatted.eyes, joint).map(({ y }) => y).sort((one, other) => one - other);
  return {
    overEyes: points[0].y - eyes[Math.floor(eyes.length / 2)],
    through: over.most,
    at: Math.round((over.by / points.length) * 360),
    point: over.worst,
    air: Math.max(...airs),
    room: top(pointsOf([hatted.crown], joint), Math.min) - top(bare, Math.max),
  };
}
