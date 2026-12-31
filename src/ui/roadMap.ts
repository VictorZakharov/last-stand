// The ridge road runs north in its own room. Bend it onto the parchment, meeting both gate thresholds.
// The road ink, the milestones and the travelling arrow use the same frame at each point of its length.
import { GATE, KEEP } from '../data/castlePlan';
import { VILLAGE_ARCH } from '../data/villageGrown';
import { BANK, EAST_SILL, WAGON_END, roadX } from '../data/wagon';
import type { Spot } from '../data/village';

export type MapPage = 'region' | 'village' | 'castle';
/** Start at the local scale in either settlement. The road itself is on the broad view. */
export function localMap(room?: string | null): MapPage {
  if (room === 'wagon') return 'region';
  return room === 'castle' || room === 'castleKeep' || room === 'castleHigh' ? 'castle' : 'village';
}
export const VILLAGE_VIEW = { x0: -65.4, x1: 65.4, z0: -52.8, z1: 52.8 };
const region = { x0: 0, x1: 308, z0: 0, z1: 308 * 63 / 78 };
const castle = { x0: -61, x1: 89, z0: -69, z1: -69 + 150 * 63 / 78 };
export const mapViews = { village: VILLAGE_VIEW, castle, region };
export const villageCentre: Spot = [72, 182];
export const wardCentre: Spot = [216, 82];
const west = { x: villageCentre[0] + VILLAGE_ARCH.x, z: villageCentre[1] + VILLAGE_ARCH.z };
const east = { x: wardCentre[0] + GATE.x, z: wardCentre[1] + BANK };
const span = EAST_SILL - WAGON_END;

/** A spot on the winding road and how far to turn a north-facing marker there, in radians. */
export function onRoad(x: number, z: number) {
  const t = Math.max(0, Math.min(1, (z - WAGON_END) / span)), s = 1 - t;
  const curve = (a: number, b: number, c: number, d: number) =>
    s * s * s * a + 3 * s * t * (s * b + t * c) + t * t * t * d;
  const slope = (a: number, b: number, c: number, d: number) =>
    s * s * (b - a) + 2 * t * s * (c - b) + t * t * (d - c);
  const cx = [east.x, east.x, west.x + 58, west.x] as const;
  const cz = [east.z, east.z + 38, west.z - 43.5, west.z] as const;
  // The last stretch at the village already runs diagonally in the road's own frame. Ease the
  // bend out here or the arrow turns twice at the gate and the road ink hooks back on itself.
  const u = Math.max(0, Math.min(1, (z - EAST_SILL + 15) / 10));
  const approach = u * u * (3 - 2 * u);
  const turn = Math.atan2(-slope(...cx), slope(...cz)) + approach * VILLAGE_ARCH.facing;
  const straight = s * roadX(WAGON_END) + t * roadX(EAST_SILL);
  const across = x - (straight + approach * (roadX(z) - straight));
  return {
    x: curve(...cx) + across * Math.cos(turn),
    z: curve(...cz) + across * Math.sin(turn),
    turn,
  };
}

/** The mark moves with the hero, disappearing on a detail of the other settlement. */
export function mapMark(page: MapPage, room: string | null, x: number, z: number) {
  const ward = localMap(room) === 'castle';
  if (page === 'castle' && !ward || page === 'village' && room) return null;
  if (room === 'castleKeep' || room === 'castleHigh') {
    x += KEEP.x;
    z += KEEP.z;
  }
  let turn = 0;
  if (page === 'region') {
    if (room === 'wagon') ({ x, z, turn } = onRoad(x, z));
    else {
      const [dx, dz] = ward ? wardCentre : villageCentre;
      x += dx;
      z += dz;
    }
  }
  const { x0, x1, z0, z1 } = mapViews[page];
  return { u: (x - x0) / (x1 - x0), v: (z - z0) / (z1 - z0), turn };
}
