// The ceilings of a floor that's all rooms (floorPlace.ts): boards over each, on joists across its shorter way; the great
// ones on carved beams.
import type { FloorPlan, PlanRoom } from '../../data/castlePlans';
import type { Node } from '../../engine/api/index.ts';
import { outTo } from './floorPlace';
import { board, boss, framed, frieze } from './joinery';
import { block } from './kit';
import type { CastleMats } from './mats';
import { corbel } from './stonework';

/** how far apart joists are at the most, and how near a wall beside them the first one lies (m) */
const APART = 1.35, BY_WALL = 0.55;
/** a great room's beams, across it: how far apart, how deep and how broad; and the joists over them (m) */
const BEAM = { apart: 3.1, high: 0.36, broad: 0.3 };

/** Where each of a run of timbers lies between \`from\` and \`to\`. */
function spaced(from: number, to: number, apart: number, edge: number): number[] {
  const [begins, long] = [from + edge, to - from - edge * 2];
  const count = Math.max(1, Math.round(long / apart));
  return Array.from({ length: count + 1 }, (_, k) => begins + (long * k) / count);
}

/** The boards along a room's four walls between its joists' ends, `high` the ceiling's: the bare plaster between them over the
 *  cornice caught the lamps as a row of bright holes. */
export function headBoards(ceiling: Node, mats: CastleMats, { west, east, north, south }: Pick<PlanRoom<string>, 'west' | 'east' | 'north' | 'south'>, high: number): void {
  const [thick, deep] = [0.04, 0.216];
  for (const x of [west + thick / 2, east - thick / 2]) board(ceiling, thick, deep, south - north, x, high - deep, (north + south) / 2, mats.beams);
  for (const z of [north + thick / 2, south - thick / 2]) board(ceiling, east - west - thick * 2, deep, thick, (west + east) / 2, high - deep, z, mats.beams);
}

/** Every room's ceiling, \`high\` over its floor; those of \`great\` on beams. */
export function roomCeilings<Id extends string>(ceiling: Node, mats: CastleMats, plan: FloorPlan<Id>, high: number, great: readonly Id[] = []): void {
  for (const room of plan.rooms) {
    const { west, east, north, south } = room;
    const { x0, x1, z0, z1 } = outTo(plan, room);
    block(ceiling, x1 - x0, 0.12, z1 - z0, (x0 + x1) / 2, high, (z0 + z1) / 2, mats.ceiling).castShadow = false;
    headBoards(ceiling, mats, room, high);
    const [wide, deep] = [east - west, south - north];
    const [middleX, middleZ] = [(west + east) / 2, (north + south) / 2];
    if (!great.includes(room.id)) {
      if (wide <= deep) for (const z of spaced(north, south, APART, BY_WALL)) board(ceiling, wide - 0.02, 0.22, 0.18, middleX, high - 0.22, z, mats.beams);
      else for (const x of spaced(west, east, APART, BY_WALL)) board(ceiling, 0.18, 0.22, deep - 0.02, x, high - 0.22, middleZ, mats.beams);
      continue;
    }
    const beams = spaced(north, south, BEAM.apart, BEAM.apart / 2);
    for (const z of beams) {
      const beam = framed(ceiling, middleX, high - 0.16 - BEAM.high, z);
      board(beam, wide - 0.02, BEAM.high, BEAM.broad, 0, 0, 0, mats.timber);
      for (const side of [-1, 1]) {
        frieze(beam, mats, 'vine', wide - 1.3, 0.17, 0, BEAM.high / 2, side * (BEAM.broad / 2), { turn: side > 0 ? 0 : Math.PI });
        boss(beam, mats, 'rosette', 0.13, side * (wide / 2 - 0.5), BEAM.high / 2, BEAM.broad / 2 + 0.004);
        corbel(framed(beam, side * (wide / 2), 0, 0, side * -Math.PI / 2), mats, 0, 0, 0.19, 0.4);
      }
    }
    const ends = [north, ...beams, south];
    for (const x of spaced(west, east, 1.1, 0.5)) {
      for (let k = 0; k + 1 < ends.length; k++) {
        const [from, to] = [ends[k] + (k ? BEAM.broad / 2 : 0), ends[k + 1] - (k + 2 < ends.length ? BEAM.broad / 2 : 0)];
        board(ceiling, 0.13, 0.16, to - from, x, high - 0.16, (from + to) / 2, mats.beams);
      }
    }
  }
}
