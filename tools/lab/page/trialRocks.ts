// `lab trialrocks`: the loose rock of the stone chamber and the Guardian's Deep laid as rock lies (round 19: rocks
// "properly placed, on the floor or fused into the wall"). Every piece the island lays (its boulders, the stones along
// its rim, the stalagmites, the chips by them: `ROCKS_LAID` in src/world/houses/trials.ts, dev builds) is read against
// the floor as drawn (the island's floor and the flagstones over it, their triangles looked up under each point): its
// foot (its points within `FOOT` of its lowest) must lie on the floor or in it, none of it standing in the air over
// the floor by more than `GAP`, and over the drop past the rim by no more than `OVER_DROP` of it; and it must show over
// the floor (`SHOWS`: a piece sunk whole is no rock). Its canary lifts one rock of each room `CANARY_LIFT` m off the
// floor and pushes one out past the rim, which must both be found. The ruins' waking is read too (wakeRocks.ts).
import type { Lab, Report } from './lab';
import { toVillage } from './village';
import { readWakeRocks } from './wakeRocks';
import { pictureRuinsPieces, readRuinsPieces } from './ruinsPieces';
import { G } from '../../../src/state';
import type { RoomId } from '../../../src/data/houses';
import { ROCKS_LAID } from '../../../src/world/houses/trials';
import type { Geometry, Mesh, Node } from '../../../src/engine/api/index.ts';
import { builtRoom } from './roomFrame';

/** What `lab trialrocks` is asked. */
export interface TrialRocksOptions { canary: boolean }

/** the rooms whose rock is read */
const ROOMS: readonly RoomId[] = ['trials', 'trialsDeep'];
/** a piece's foot: its points within this of its lowest (m) */
const FOOT = 0.05;
/** the most a foot's point may stand over the floor under it before it counts as in the air (m) */
const GAP = 0.04;
/** the most of a foot that may stand in the air or over the drop (a share of its points) */
const OVER_DROP = 0.25;
/** how much of a piece must stand over the floor to show (m, its top over the floor under its middle) */
const SHOWS = 0.04;
/** the floor's grid for looking up its triangles (m a cell) */
const CELL = 0.5;
/** how far the canary lifts a rock, and pushes another out from the middle past any rim (m) */
const CANARY_LIFT = 0.3;
const CANARY_OUT = 40;

/** The floor's triangles on a grid of cells, each cell's triangles' indices, for the floor's height under a point. */
interface Floor { points: Float32Array; cells: Map<string, number[]> }

/** A cell's key. */
const cellKey = (i: number, j: number): string => `${i},${j}`;

/** The triangles of `mesh` (in its parent's space: the room's), each its three corners, as a flat array. */
function trianglesOf(mesh: Mesh): Float32Array {
  const geometry = mesh.geometry as Geometry, position = geometry.attributes.position;
  const index = geometry.index?.array as ArrayLike<number> | undefined;
  const count = index ? index.length : position.count;
  const out = new Float32Array(count * 3), at = mesh.position;
  for (let k = 0; k < count; k++) {
    const i = index ? index[k] : k;
    out[k * 3] = position.getX(i) + at.x;
    out[k * 3 + 1] = position.getY(i) + at.y;
    out[k * 3 + 2] = position.getZ(i) + at.z;
  }
  return out;
}

/** The floor of a room: its island's skin and the flagstones over it. */
function floorOf(group: Node): Floor {
  const parts = ['island', 'flagstones'].map((name) => group.getObjectByName(name) as Mesh | undefined)
    .filter((mesh): mesh is Mesh => Boolean(mesh)).map(trianglesOf);
  const total = parts.reduce((sum, part) => sum + part.length, 0), points = new Float32Array(total);
  let offset = 0;
  for (const part of parts) {
    points.set(part, offset);
    offset += part.length;
  }
  const cells = new Map<string, number[]>();
  for (let t = 0; t < points.length; t += 9) {
    const xs = [points[t], points[t + 3], points[t + 6]], zs = [points[t + 2], points[t + 5], points[t + 8]];
    for (let i = Math.floor(Math.min(...xs) / CELL); i <= Math.floor(Math.max(...xs) / CELL); i++) {
      for (let j = Math.floor(Math.min(...zs) / CELL); j <= Math.floor(Math.max(...zs) / CELL); j++) {
        const key = cellKey(i, j), list = cells.get(key);
        if (list) list.push(t);
        else cells.set(key, [t]);
      }
    }
  }
  return { points, cells };
}

/** The floor's highest point under (x, z) (m), or null where no floor is (over the drop). */
function floorAt(floor: Floor, x: number, z: number): number | null {
  const list = floor.cells.get(cellKey(Math.floor(x / CELL), Math.floor(z / CELL)));
  let best: number | null = null;
  for (const t of list ?? []) {
    const y = heightIn(floor.points, t, x, z);
    if (y !== null && (best === null || y > best)) best = y;
  }
  return best;
}

/** The height of the triangle at `t` over (x, z), or null where (x, z) is outside it. */
function heightIn(p: Float32Array, t: number, x: number, z: number): number | null {
  const ax = p[t], az = p[t + 2], bx = p[t + 3], bz = p[t + 5], cx = p[t + 6], cz = p[t + 8];
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-9) return null;
  const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
  const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
  const w = 1 - u - v;
  if (u < -1e-6 || v < -1e-6 || w < -1e-6) return null;
  return u * p[t + 1] + v * p[t + 4] + w * p[t + 7];
}

/** How one piece lies: its foot's share in the air or over the drop, its worst gap (m), how far it shows over the
 *  floor (m), and where it is. */
interface Lie { air: number; drop: number; gap: number; shows: number; x: number; z: number }

/** How the piece of points `points` lies on `floor`, moved by (dx, dy, dz) (the canary's). */
function lieOf(floor: Floor, points: ArrayLike<number>, dx = 0, dy = 0, dz = 0): Lie {
  let lowest = Infinity, top = -Infinity, sx = 0, sz = 0;
  const n = points.length / 3;
  for (let i = 0; i < points.length; i += 3) {
    lowest = Math.min(lowest, points[i + 1]);
    top = Math.max(top, points[i + 1]);
    sx += points[i];
    sz += points[i + 2];
  }
  const x = sx / n + dx, z = sz / n + dz;
  let foot = 0, air = 0, drop = 0, gap = 0;
  for (let i = 0; i < points.length; i += 3) {
    if (points[i + 1] > lowest + FOOT) continue;
    foot++;
    const under = floorAt(floor, points[i] + dx, points[i + 2] + dz);
    if (under === null) {
      drop++;
      continue;
    }
    const over = points[i + 1] + dy - under;
    gap = Math.max(gap, over);
    if (over > GAP) air++;
  }
  const middle = floorAt(floor, x, z);
  return { air: air / foot, drop: drop / foot, gap, shows: top + dy - (middle ?? -Infinity), x, z };
}

/** A piece's position points. */
const pointsOf = (geometry: Geometry): ArrayLike<number> => geometry.attributes.position.array as ArrayLike<number>;

/** What one room's rock was seen to do. */
interface RoomRead { pieces: number; inAir: Lie[]; overDrop: Lie[]; sunk: Lie[]; worstGap: number }

/** A room's rock read against its floor. */
function readRoom(floor: Floor, laid: { rocks: Geometry[]; chips: Geometry[] }): RoomRead {
  const read: RoomRead = { pieces: 0, inAir: [], overDrop: [], sunk: [], worstGap: 0 };
  for (const geometry of [...laid.rocks, ...laid.chips]) {
    const lie = lieOf(floor, pointsOf(geometry));
    read.pieces++;
    if (lie.drop > OVER_DROP) read.overDrop.push(lie);
    else if (lie.air > OVER_DROP) read.inAir.push(lie);
    if (lie.shows < SHOWS) read.sunk.push(lie);
    if (lie.drop <= OVER_DROP) read.worstGap = Math.max(read.worstGap, lie.gap);
  }
  return read;
}

/** Where a piece is, in a word. */
const at = (lie: Lie): string => `(${lie.x.toFixed(1)}, ${lie.z.toFixed(1)})`;

/** The first few of a list of pieces, where they are. */
const some = (lies: Lie[]): string => lies.slice(0, 4).map(at).join(', ') + (lies.length > 4 ? '...' : '');

/** The canary: a rock lifted off the floor and one pushed out over the drop, each read as the measure reads any. */
function canaryCaught(floor: Floor, laid: { rocks: Geometry[] }): { lifted: boolean; out: boolean } {
  const rock = laid.rocks[0];
  if (!rock) return { lifted: false, out: false };
  const points = pointsOf(rock), lifted = lieOf(floor, points, 0, CANARY_LIFT, 0);
  const lie = lieOf(floor, points), reach = Math.hypot(lie.x, lie.z) || 1;
  const pushed = lieOf(floor, points, (lie.x / reach) * CANARY_OUT, 0, (lie.z / reach) * CANARY_OUT);
  return { lifted: lifted.air > OVER_DROP, out: pushed.drop > OVER_DROP };
}

/** `lab trialrocks`: every loose rock of both islands on its floor. */
export async function trialRocks(lab: Lab, options: TrialRocksOptions): Promise<Report> {
  await toVillage(lab);
  const lines: string[] = [], problems: string[] = [];
  for (const id of ROOMS) {
    if (!G.arena.roomIsBuilt(id)) await G.arena.buildRoom(id);
    const laid = ROCKS_LAID[id], group = builtRoom(id)?.group;
    if (!laid || !group) {
      problems.push(`${id}: no rock recorded (a dev build records it as the room is built)`);
      continue;
    }
    const floor = floorOf(group), read = readRoom(floor, laid);
    lines.push(`${id}: ${read.pieces} pieces; ${read.inAir.length} in the air, ${read.overDrop.length} over the drop, `
      + `${read.sunk.length} sunk whole; the worst gap under a foot ${(read.worstGap * 100).toFixed(1)} cm`);
    // Read the original pieces before batching combines different kinds of stone into the same draw.
    const count = (pieces: Geometry[]): number =>
      pieces.reduce((sum, g) => sum + (g.index?.count ?? g.attributes.position.count) / 3, 0);
    lines.push(
      `${id} triangles: boulders and spires ${count(laid.rocks.slice(0, laid.kerbFrom))}, chips ${
        count(laid.chips)
      }, ` +
        `kerb ${count(laid.rocks.slice(laid.kerbFrom))}, flagstones ${count([laid.flags])}`
    );
    if (options.canary) {
      const caught = canaryCaught(floor, laid);
      lines.push(`${id} canary: a rock lifted ${CANARY_LIFT} m ${caught.lifted ? 'caught' : 'missed'}, one pushed `
        + `${CANARY_OUT} m out, past the rim, ${caught.out ? 'caught' : 'missed'}`);
      if (!caught.lifted || !caught.out) problems.push(`${id}: canary missed`);
      continue;
    }
    if (read.inAir.length) problems.push(`${id}: ${read.inAir.length} pieces in the air: ${some(read.inAir)}`);
    if (read.overDrop.length)
      problems.push(`${id}: ${read.overDrop.length} pieces over the drop: ${some(read.overDrop)}`);
    if (read.sunk.length) problems.push(`${id}: ${read.sunk.length} pieces sunk whole: ${some(read.sunk)}`);
  }
  readWakeRocks(options.canary, lines, problems);
  const inAir = readRuinsPieces(options.canary, lines, problems);
  await lab.step(1);
  const moments = options.canary ? [] : await pictureRuinsPieces(lab, inAir);
  return { text: lines.join('\n'), problems, moments };
}
