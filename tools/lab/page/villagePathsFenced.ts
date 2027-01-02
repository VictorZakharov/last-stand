// `lab village`'s paths and the palisade (`pathsInside`): every road and footpath meets the palisade's line only in
// one of its gaps (from the owner, of a path the minimap drew running under the logs in the grown village: "shouldn't
// be blocking the path, right?"): the minimap drew the palisade as a closed ring over the roads, the world's open in
// its gaps. Read from the plan alone, as the builder lays it, and from the minimap's runs of logs as it draws them
// (`fenceRuns`). `canary` moves a gap 12 m along the palisade, off its road, and draws the minimap's ring closed:
// each must be found.
import { COTTAGES, ENTRANCES, GAP_HALF } from '../../../src/data/village';
import { VILLAGE_ARCH } from '../../../src/data/villageGrown';
import { BIOME_IDS } from '../../../src/data/biomes';
import { footpathOf, palisadePolygon, roadLines, toPolyline } from '../../../src/world/villagePlan';
import type { LightsChecked } from './villageLights';

/** a point of the plan (m: x, z) */
type Point = readonly [number, number];
/** a path's line and its half width (m), and its name */
interface PathLine { name: string; line: readonly Point[]; half: number }
/** where a path runs into the palisade's logs */
interface Crossing { name: string; at: Point; fromGap: number }

/** a footpath's half width (m: as `world/village.ts` lays them) */
const FOOTPATH_HALF = 0.6;
/** how far along the palisade the canary moves the first gap (m) */
const CANARY_SHIFT = 12;

/** Every road and cottage footpath of the plan. */
function pathsOf(): PathLine[] {
  const roads = roadLines.map((road, index): PathLine =>
    ({ name: `road ${index}`, line: road.line, half: road.width / 2 }));
  const footpaths: PathLine[] = [];
  COTTAGES.forEach((cottage, index) => {
    const line = footpathOf(cottage);
    if (line) footpaths.push({ name: `cottage ${index}'s footpath`, line, half: FOOTPATH_HALF });
  });
  return [...roads, ...footpaths];
}

/** The gaps' middles, the first moved along the palisade's line for the canary. */
function gapsOf(fence: readonly Point[], canary: boolean): Point[] {
  const gaps = BIOME_IDS.map((id): Point => ENTRANCES[id].gap);
  gaps.push([VILLAGE_ARCH.x, VILLAGE_ARCH.z]);
  if (!canary) return gaps;
  const fromFirst = (p: Point): number => Math.hypot(p[0] - gaps[0][0], p[1] - gaps[0][1]);
  const nearest = fence.reduce((best, p, index) => (fromFirst(p) < fromFirst(fence[best]) ? index : best), 0);
  const step = Math.hypot(fence[1][0] - fence[0][0], fence[1][1] - fence[0][1]);
  const moved = fence[(nearest + Math.round(CANARY_SHIFT / step)) % fence.length];
  return [moved, ...gaps.slice(1)];
}

/** Where each path runs into the palisade's logs away from every gap, its worst point for each. */
export function crossings(paths: readonly PathLine[], fence: readonly Point[], gaps: readonly Point[]): Crossing[] {
  const found: Crossing[] = [];
  for (const path of paths) {
    let worst: Crossing | null = null;
    for (const at of path.line) {
      if (toPolyline(at[0], at[1], fence as [number, number][], true) > path.half) continue;
      const fromGap = Math.min(...gaps.map((gap) => Math.hypot(at[0] - gap[0], at[1] - gap[1])));
      if (fromGap < GAP_HALF) continue;
      if (!worst || fromGap > worst.fromGap) worst = { name: path.name, at, fromGap };
    }
    if (worst) found.push(worst);
  }
  return found;
}

/** Where each path runs under one of the minimap's runs of logs, its first point for each. */
export function drawnOver(paths: readonly PathLine[], runs: readonly (readonly Point[])[]): Crossing[] {
  const found: Crossing[] = [];
  for (const path of paths) {
    const underLogs = (p: Point): boolean =>
      runs.some((run) => toPolyline(p[0], p[1], run as [number, number][]) < path.half);
    const at = path.line.find(underLogs);
    if (at) found.push({ name: path.name, at, fromGap: 0 });
  }
  return found;
}

/** The minimap's runs of logs, or none where this commit draws its palisade as one ring (`fenceRuns`). */
async function minimapRuns(canary: boolean, fence: readonly Point[]): Promise<Point[][] | null> {
  if (canary) return [[...fence, fence[0]]];
  const minimap: { fenceRuns?: () => Point[][] } = await import('../../../src/ui/villageMinimap');
  return minimap.fenceRuns ? minimap.fenceRuns() : null;
}

/** Check the actual paths and openings independently of the browser's minimap. */
export function planCrossings(canary: boolean): { paths: PathLine[]; found: Crossing[] } {
  const fence = palisadePolygon(360).map(([x, z]): Point => [x, z]);
  const paths = pathsOf();
  return { paths, found: crossings(paths, fence, gapsOf(fence, canary)) };
}

/** Every road and footpath meets the palisade only in a gap, and the minimap draws no logs over one. */
export async function pathsInside(canary: boolean): Promise<LightsChecked> {
  const { paths, found } = planCrossings(canary);
  const said = (crossing: Crossing): string => `${crossing.name} runs into the palisade at `
    + `(${crossing.at[0].toFixed(1)}, ${crossing.at[1].toFixed(1)}), ${crossing.fromGap.toFixed(1)} m from a gap`;
  const runs = await minimapRuns(canary, palisadePolygon(120).map(([x, z]): Point => [x, z]));
  const drawn = runs ? drawnOver(paths, runs) : [];
  const saidDrawn = (crossing: Crossing): string => `the minimap draws the palisade over ${crossing.name} at `
    + `(${crossing.at[0].toFixed(1)}, ${crossing.at[1].toFixed(1)})`;
  const lines = [
    `${paths.length} roads and footpaths read against the palisade: ${found.length} run into it`,
    runs
      ? `the minimap's palisade in ${runs.length} runs: ${drawn.length} paths under its logs`
      : "the minimap's palisade: one ring",
  ];
  if (canary) return { lines, problems: [], caught: found.length > 0 && drawn.length > 0, moments: [] };
  const problems = [...found.map(said), ...drawn.map(saidDrawn)];
  return { lines: [...lines, ...problems], problems, caught: null, moments: [] };
}
