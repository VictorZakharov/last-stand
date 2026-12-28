// Highwarden's royal garden (world/castle/garden.ts builds it): a walled terrace east of the ring, reached from the Marshal's
// own court by a barred way under a tower of the east wall (`POSTERN`, data/castlePlan.ts). The Marshal's mother laid it
// out; Alder Quince has kept it since, with one rose planted for each season the Marshal's been away. In the ward's frame.
import type { CastleFolk, WardSpot } from './castle.ts';
import { POSTERN_AT, WALLS } from './castlePlan.ts';

/** the garden's middle, the fountain's: the way to it from the postern runs straight */
const [MIDDLE_X, MIDDLE_Z] = [47.6, -19.8];
/** The garden's reach (m), from the ring's wall to its eastern alcove, and its middle. */
export const GARDEN = { x0: POSTERN_AT.x + WALLS.thick / 2, x1: MIDDLE_X + 17.4, z0: MIDDLE_Z - 17.2, z1: MIDDLE_Z + 17.2, x: MIDDLE_X, z: MIDDLE_Z };

/** a spot by how far it is from the fountain (east, south) */
export const byFountain = (east: number, south: number): WardSpot => [GARDEN.x + east, GARDEN.z + south];

/** A line of points smoothly through `through` (Catmull and Rom's), `steps` a stretch, its ends its own. */
export function smoothLine(through: readonly WardSpot[], steps: number): WardSpot[] {
  const line: WardSpot[] = [];
  const last = through.length - 1;
  for (let k = 0; k < last; k++) {
    const [p, q, r, s] = [through[Math.max(0, k - 1)], through[k], through[k + 1], through[Math.min(last, k + 2)]];
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const on = (c: 0 | 1): number => 0.5 * (2 * q[c] + (r[c] - p[c]) * t + (2 * p[c] - 5 * q[c] + 4 * r[c] - s[c]) * t * t
        + (3 * q[c] - p[c] - 3 * r[c] + s[c]) * t * t * t);
      line.push([on(0), on(1)]);
    }
  }
  line.push(through[last]);
  return line;
}

/** The garden's edge from the fountain, an oval let out into an alcove north, east and south: its hedge from the ring's
 *  wall round to the south east, and its balustrade over the hills from there to the ring's eastern tower. (From the
 *  owner, of the square it was: "can we not have rectangular regions? it looks boring", "I mean outer edges".) */
const EDGE = {
  hedge: [[-13.9, -11.3], [-9.9, -13.7], [-5.6, -13.5], [-3.2, -16.2], [0, -17.2], [3.2, -16.2], [5.6, -13.6], [9.8, -11.6],
    [12.8, -7.8], [13.7, -4.6], [16.2, -3.2], [17.4, 0], [16.2, 3.2], [13.7, 4.6], [12.8, 7.8], [9.8, 11.6]],
  rail: [[9.8, 11.6], [5.6, 13.6], [3.2, 16.2], [0, 17.2], [-3.2, 16.2], [-5.6, 13.6], [-9, 13.4], [-14.2, 12.4]],
} satisfies Record<string, readonly WardSpot[]>;
/** the hedge's line, `each` pieces from one of its corners to the next */
export const hedgeLine = (each: number): WardSpot[] => smoothLine(EDGE.hedge, each);
export const HEDGE_LINE = hedgeLine(5);
export const RAIL_LINE = smoothLine(EDGE.rail, 2);
/** the garden's whole outline, hedge and balustrade, in the ward's own metres: the rail alone is half of it */
export const GARDEN_LINE: readonly WardSpot[] = [...HEDGE_LINE, ...RAIL_LINE.slice(1)].map(([east, south]) => byFountain(east, south));

/** the ring walk's inner and outer edge, round the beds (m from the fountain) */
export const RING = { from: 10.9, to: 12.5 };
/** The four beds curve round the fountain between the ways to it: how far out from and to, and how wide each way is
 *  left either side of its middle (m). */
export const BED = { from: 6.3, to: 10.5, way: 2.05 };

/** The beds' outlines, their corners rounded, from the fountain. */
export const BEDS: readonly (readonly WardSpot[])[] = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([e, s]) => {
  const arc = (r: number, back: boolean): WardSpot[] => {
    const first = Math.asin(BED.way / r), last = Math.PI / 2 - first;
    const spots = Array.from({ length: 13 }, (_, k): WardSpot => {
      const way = first + ((last - first) * (back ? 12 - k : k)) / 12;
      return [Math.cos(way) * r, Math.sin(way) * r];
    });
    return spots;
  };
  let line = [...arc(BED.to, false), ...arc(BED.from, true)];
  // (each corner cut, and cut again)
  for (let pass = 0; pass < 3; pass++) {
    line = line.flatMap(([x, z], k): WardSpot[] => {
      const [nx, nz] = line[(k + 1) % line.length];
      return [[x * 0.75 + nx * 0.25, z * 0.75 + nz * 0.25], [x * 0.25 + nx * 0.75, z * 0.25 + nz * 0.75]];
    });
  }
  return line.map(([x, z]): WardSpot => [x * e, z * s]);
});

/** The beds in convex pieces of four corners each, in the ward's frame: what keeps a body off them. */
export const bedPieces = (): WardSpot[][] => BEDS.flatMap((line) => {
  // (cut across from the inner edge to the outer, like a fan)
  const across = line.map(([x, z]) => ({ way: Math.atan2(z, x), r: Math.hypot(x, z) }));
  const ways = across.map(({ way }) => way), from = Math.min(...ways), to = Math.max(...ways);
  const middle = (BED.from + BED.to) / 2, cuts = 10;
  // (finer towards its ends, where its corners are rounded)
  const cut = (k: number): number => from + ((to - from) * (1 - Math.cos((Math.PI * k) / cuts))) / 2;
  const edge = (way: number, outer: boolean): WardSpot => {
    const near = across.filter(({ r }) => (r > middle) === outer);
    const { r } = near.reduce((a, b) => (Math.abs(b.way - way) < Math.abs(a.way - way) ? b : a));
    return byFountain(Math.cos(way) * r, Math.sin(way) * r);
  };
  return Array.from({ length: cuts }, (_, k) => {
    const [a, b] = [cut(k), cut(k + 1)];
    return [edge(a, false), edge(b, false), edge(b, true), edge(a, true)];
  });
});

/** the rose arches over the four ways to the fountain: how far out they stand, their half width (m) */
export const ARCHES = { out: 5.75, half: 1.7, deep: 0.34 };
/** the rotunda in the eastern alcove: how far east of the fountain, and its columns' ring (m) */
export const ROTUNDA = { east: 14.6, r: 1.75, columns: 6, high: 2.7 };
/** the blossom trees, from the fountain */
export const TREES: readonly WardSpot[] = [[-10.2, -10.9], [9.7, -9.5], [9.7, 9.5]];

const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = 0;
/** Stand on the fountain side of the east arch, facing the shoots on its south upright. */
export const ARCH_WORK = byFountain(ARCHES.out - ARCHES.deep - 0.9, ARCHES.half - 0.13);

/** The garden's keeper, among the ward's folk (each leg of the round straight: by the arches' middles and round the fountain). */
export const GARDEN_FOLK: readonly CastleFolk[] = [
  { id: 'gardener', name: 'Alder Quince', title: 'Royal Gardener', round: [
    { at: byFountain(1.3, 9.4), facing: EAST, deed: 'prune', secs: 21 },
    { at: byFountain(0.9, 5), facing: SOUTH + 2.4, deed: 'survey', secs: 2 },
    { at: ARCH_WORK, facing: EAST - 0.15, deed: 'prune', secs: 15 },
    { at: byFountain(0.9, -5), facing: WEST, deed: 'survey', secs: 2 },
    { at: byFountain(-1.3, -9.4), facing: WEST, deed: 'prune', secs: 18 },
    { at: byFountain(0.9, -5), facing: SOUTH, deed: 'survey', secs: 5 },
    { at: ARCH_WORK, facing: EAST - 0.15, deed: 'prune', secs: 9 },
    { at: byFountain(0.9, 5), facing: EAST, deed: 'survey', secs: 2 },
  ] },
];
