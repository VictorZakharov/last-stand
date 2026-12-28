// The great stair's flanks: the round walls under its sweeping flights and the great flight's own two sides, each in raised
// panels between a plinth and a rail that follows the steps, the Marshal's device or a rosette cut in their middles.
import { STAIR } from '../../data/castleKeep';
import { Vec3, type Node } from '../../engine/api/index.ts';
import { STRING } from './balustrade';
import { newOutline, sawnOut } from './eased';
import { board, boss, fine, relief } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { EDGE, FOOT, INNER, LANDING, LONG, onSweep, ribbon, RISE, sweepEdge, TURN } from './sweepLine';

/** the round wall's face to the hall, from the turn's middle (m) */
const FACE = INNER - STRING.thick / 2;
/** the panels round a sweep; their stiles' width and the bead round each one's inside, and how far each stands off (m) */
const PANELS = 4, STILE = { wide: 0.13, out: 0.035 }, BEAD = { wide: 0.032, out: 0.055 };
/** the plinth's top, and how far under the steps' edges a panel's head is (m) */
const LOW = 0.4, UNDER = 0.3;

type Height = (along: number) => number;

/** A sweeping flight's round wall panelled, `side` of the hall. */
export function* sweepPanels(node: Node, mats: CastleMats, side: number): Generator<void> {
  const flip = new Vec3(side, 1, 1);
  const inward = onSweep(TURN / 2, 0).sub(onSweep(TURN / 2, 1)).multiply(flip);
  /** A band on the wall from `from` to `to` along it, standing `out` of it. */
  const band = (from: number, to: number, low: Height, high: Height, out: number): void => {
    const steps = Math.max(2, Math.ceil((to - from) / 0.22));
    const line = (off: number, height: Height): Vec3[] => Array.from({ length: steps + 1 }, (_, k) => {
      const along = from + ((to - from) * k) / steps;
      return onSweep(along, FACE - off).setY(height(along)).multiply(flip);
    });
    const [foot, head] = [line(out, low), line(out, high)];
    const [footIn, headIn] = [line(0, low), line(0, high)];
    add(node, ribbon(foot, head, inward), mats.marble);
    add(node, ribbon(head, headIn, new Vec3(0, 1, 0)), mats.marble);
    add(node, ribbon(foot, footIn, new Vec3(0, -1, 0)), mats.marble);
    for (const [end, way] of [[0, -1], [steps, 1]]) {
      const along = foot[Math.min(end + 1, steps)].clone().sub(foot[Math.max(end - 1, 0)]).multiplyScalar(way);
      add(node, ribbon([foot[end], head[end]], [footIn[end], headIn[end]], along), mats.marble);
    }
  };
  const rail: Height = (along) => sweepEdge(along) - UNDER;
  band(0, LONG, () => LOW, () => LOW + STILE.wide, STILE.out);
  band(0, LONG, (along) => rail(along) - STILE.wide, rail, STILE.out);
  const pitch = (LONG - STILE.wide) / PANELS;
  for (let k = 0; k <= PANELS; k++) band(k * pitch, k * pitch + STILE.wide, () => LOW + STILE.wide, (along) => rail(along) - STILE.wide, STILE.out - 0.002);
  for (let k = 0; k < PANELS; k++) {
    yield;
    const [from, to] = [k * pitch + STILE.wide, (k + 1) * pitch];
    const [foot, head] = [LOW + STILE.wide, (along: number): number => rail(along) - STILE.wide];
    // (a bead round its inside)
    band(from, to, () => foot, () => foot + BEAD.wide, BEAD.out);
    band(from, to, (along) => head(along) - BEAD.wide, head, BEAD.out);
    for (const at of [from, to - BEAD.wide]) band(at, at + BEAD.wide, () => foot + BEAD.wide, (along) => head(along) - BEAD.wide, BEAD.out - 0.002);
    // (what's cut in its middle, a little off the wall, which curves round behind it)
    const middle = (from + to) / 2;
    const p = onSweep(middle, FACE - 0.03).multiply(flip);
    const out = onSweep(middle, 0).sub(onSweep(middle, 1)).multiply(flip);
    const tall = Math.min(1.35, (head(middle) - foot) * 0.68);
    const [turn, y] = [Math.atan2(out.x, out.z), (foot + head(middle)) / 2];
    relief(node, mats, 'device', tall * 0.68, tall, p.x, y, p.z, { turn, material: mats.carvedStone });
  }
}

/** A convex outline drawn in by `by` all round, its corners in order. */
function drawnIn(corners: readonly (readonly [number, number])[], by: number): [number, number][] {
  const n = corners.length;
  const area = corners.reduce((sum, [x, y], k) => sum + x * corners[(k + 1) % n][1] - corners[(k + 1) % n][0] * y, 0);
  const edges = corners.map(([x, y], k) => {
    const [toX, toY] = corners[(k + 1) % n];
    const long = Math.hypot(toX - x, toY - y), way = Math.sign(area);
    const [inX, inY] = [(-(toY - y) / long) * way, ((toX - x) / long) * way];
    return { x: x + inX * by, y: y + inY * by, dx: toX - x, dy: toY - y };
  });
  return edges.map((edge, k) => {
    const last = edges[(k + n - 1) % n];
    const share = ((edge.x - last.x) * edge.dy - (edge.y - last.y) * edge.dx) / (last.dx * edge.dy - last.dy * edge.dx);
    return [last.x + last.dx * share, last.y + last.dy * share];
  });
}

/** The great flight's two sides: a plinth, and one raised panel between it and the steps, a rosette in it. */
export function flightPanels(node: Node, mats: CastleMats): void {
  const face = EDGE + STRING.thick / 2;
  const foot = FOOT - 2.4 * STAIR.run;
  const top = (z: number): number => Math.min(LANDING, RISE + ((FOOT - z) / STAIR.run) * RISE) + STRING.over - UNDER;
  const [back, front] = [STAIR.head + 0.05, foot - 0.52];
  const corners: [number, number][] = [[back, LOW + 0.03], [front, LOW + 0.03], [front, top(front)], [back, top(back)]];
  const trace = (path: ReturnType<typeof newOutline>, points: readonly (readonly [number, number])[]): typeof path => {
    points.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.lineTo(...(points[0] as [number, number]));
    return path;
  };
  for (const side of [-1, 1]) {
    for (const [off, wide, out] of [[0, STILE.wide, STILE.out], [STILE.wide - 0.002, BEAD.wide, BEAD.out]]) {
      const outline = trace(newOutline(), off ? drawnIn(corners, off) : corners);
      outline.holes.push(trace(newOutline(), drawnIn(corners, off + wide).reverse()));
      add(node, sawnOut(outline, out, 1).rotateY(-Math.PI / 2), mats.marble, side > 0 ? face + out : -face, 0, 0);
    }
    const middle = back + (front - back) * 0.36;
    boss(node, mats, 'rosette', 0.27, side * (face + 0.002), (LOW + top(middle)) / 2 + 0.05, middle, { turn: (side * Math.PI) / 2, material: mats.carvedStone });
    fine(board(node, 0.07, 0.334, foot - 0.3 - STAIR.head, side * (face + 0.035), 0, (foot - 0.3 + STAIR.head) / 2, mats.marble, { ease: 0.01 }));
    fine(board(node, 0.045, 0.058, foot - 0.3 - STAIR.head, side * (face + 0.0225), 0.334, (foot - 0.3 + STAIR.head) / 2, mats.marble, { ease: 0.012 }));
  }
}
