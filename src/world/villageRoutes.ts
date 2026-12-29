// Residents follow the lines actually worn into the meadow. Only the last few steps
// to a doorstep, stall or work site should leave a lane. A ford is never a shortcut.
import { COTTAGES, type Spot } from '../data/village';
import { HERO_RADIUS } from '../data/balance';
import { FARM_WAYS, WOOD_WAYS } from '../data/littleWood';
import { BACK_PATHS } from '../data/sunkenTrials';
import { deckAt, landHeight, windingLine } from './villageLand';
import { roadLines, footpathOf, SQUARE_EDGE } from './villagePlan';
import { weightedWay } from './walkPath';

function lanes(n: number, cell: number, half: number) {
  const cost = new Float32Array(n * n).fill(8);
  function mark(line: readonly Spot[], radius: number) {
    const reach = Math.ceil((radius + 0.7) / cell);
    for (const [x, z] of line) {
      const i = Math.floor((x + half) / cell), j = Math.floor((z + half) / cell);
      for (let b = Math.max(1, j - reach); b <= Math.min(n - 2, j + reach); b++) {
        for (let a = Math.max(1, i - reach); a <= Math.min(n - 2, i + reach); a++) {
          const d = Math.hypot((a + 0.5) * cell - half - x, (b + 0.5) * cell - half - z);
          cost[b * n + a] = Math.min(cost[b * n + a], 1 + 0.25 * d / radius + 8 * Math.max(0, d - radius));
        }
      }
    }
  }
  mark([[0, 0]], SQUARE_EDGE);
  for (const { line, width } of roadLines) mark(line, width * 0.5);
  for (const c of COTTAGES) mark(footpathOf(c) ?? [], 0.76);
  for (const way of [...WOOD_WAYS, ...FARM_WAYS]) mark(windingLine(way), 0.72);
  for (const way of BACK_PATHS) mark(windingLine(way.map(([x, z]) => [x, z])), 0.72);
  // Keep a half-cell of dry margin for rounding corners at the water's edge.
  for (let k = 0; k < cost.length; k++) {
    const x = (k % n + 0.5) * cell - half, z = (Math.floor(k / n) + 0.5) * cell - half;
    if (landHeight(x, z) < -0.025 && deckAt(x, z) === null) cost[k] = 0;
  }
  return cost;
}

export function villageRoute(x: number, z: number, tx: number, tz: number): Spot[] {
  const route = weightedWay(x, z, tx, tz, HERO_RADIUS, lanes);
  if (route.found) return route.points;
  // An unreachable destination must never turn into a straight walk through the river.
  if (import.meta.env.DEV) console.warn('No dry village route', x, z, tx, tz);
  return [];
}
