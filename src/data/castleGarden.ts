// Highwarden's royal garden (world/castle/garden.ts builds it): a walled terrace east of the ward, reached by a postern
// through the ward's east wall between the stable and the kitchen. The Marshal's mother laid it out; Alder Quince has
// kept it since, with one rose planted for each season the Marshal's been away. In the ward's frame (data/castle.ts).
import { WARD, type CastleFolk, type WardSpot } from './castle';

/** the postern through the east wall: its middle (z), its half width and its height to the arch's spring (m) */
export const POSTERN = { z: WARD.half / 3, half: 1.2, spring: 1.75 };

/** The garden's floor (m): from the ward's wall to its hedge, and its middle, the fountain's. */
export const GARDEN = { x0: WARD.half + WARD.thick, x1: 46.6, z0: POSTERN.z - 16, z1: POSTERN.z + 16, x: 33.8, z: POSTERN.z };

/** a spot by how far it is from the fountain (east, south) */
export const byFountain = (east: number, south: number): WardSpot => [GARDEN.x + east, GARDEN.z + south];

/** The parterre's beds, by their middles from the fountain and their half sizes (m): the great ones, a compartment a
 *  colour, and the small ones round the crossing, a standard rose in each. */
export const BEDS: readonly { east: number; south: number; half: WardSpot; great: boolean }[] = [-1, 1].flatMap((e) => [-1, 1].flatMap((s) => [
  { east: e * 5.8, south: s * 9.6, half: [3.6, 3.4] as const, great: true },
  { east: e * 7.2, south: s * 3.4, half: [1.15, 1.15] as const, great: false },
]));

/** the rose arches over the four ways to the fountain: how far out they stand, their half width (m) */
export const ARCHES = { out: 5.9, half: 1.7 };
/** the rotunda at the far end of the long walk: how far east of the fountain, and its columns' ring (m) */
export const ROTUNDA = { east: 10.4, r: 1.75, columns: 6, high: 2.7 };
/** the blossom trees, from the fountain */
export const TREES: readonly WardSpot[] = [[-11, -13.6], [11, -13.4], [11, 13.2]];

const EAST = Math.PI / 2, WEST = -Math.PI / 2, SOUTH = 0;

/** The garden's keeper, among the ward's folk (each leg of the round straight: by the arches' middles and round the fountain). */
export const GARDEN_FOLK: readonly CastleFolk[] = [
  { id: 'gardener', name: 'Alder Quince', title: 'Royal Gardener', round: [
    { at: byFountain(1.3, 9.4), facing: EAST, deed: 'prune', secs: 21 },
    { at: byFountain(0.9, 5), facing: SOUTH + 2.4, deed: 'survey', secs: 2 },
    { at: byFountain(5.3, 1.4), facing: SOUTH + 0.7, deed: 'prune', secs: 15 },
    { at: byFountain(0.9, -5), facing: WEST, deed: 'survey', secs: 2 },
    { at: byFountain(-1.2, -9.4), facing: WEST, deed: 'prune', secs: 18 },
    { at: byFountain(0.9, -5), facing: SOUTH, deed: 'survey', secs: 5 },
    { at: byFountain(5.3, 1.4), facing: SOUTH + 0.4, deed: 'prune', secs: 9 },
    { at: byFountain(0.9, 5), facing: EAST, deed: 'survey', secs: 2 },
  ] },
];
