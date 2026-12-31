// The land's own surface: one sheet from under the walls out to the mountains, its squares as many round at the walls as at
// the edge, so each covers about as much of the picture. What the ground is made of is the look's to paint
// (engine/looks/highland.ts), from what each corner tells it in its colour and in its uv, which no picture is laid by.
import { insideRing } from '../../../data/castlePlan';
import { Attribute, Geometry, type Node } from '../../../engine/api/index.ts';
import { TAU } from '../../../util';
import type { CastleMats } from '../mats';
import { piece } from '../../solids';
import { put } from '../wallwork';
import { woodsAt } from './cover';
import type { Beside } from './lines';
import { eased } from './noise';
import { cutHighland } from './roadJoin';
import { dugAt, EDGE, inTarn, LAND, landHigh, roadBy, slidAt, stream, TARN } from './lie';

/** how many corners round and how many out, and in how many pieces round: those behind him aren't drawn */
const ROUND = 288, OUT = 98, PIECES = 8;
/** how far from a road's middle and from the water's edge a corner tells its distance (m) */
export const TOLD = { road: 8, water: 10 };

/** How far out of the land's middle the ring's walls are, the way `way` (rad): their middle line. */
function underWall(way: number): number {
  let [inside, outside] = [0, 80];
  while (outside - inside > 0.02) {
    const r = (inside + outside) / 2;
    if (insideRing(LAND.x + Math.sin(way) * r, LAND.z + Math.cos(way) * r)) inside = r;
    else outside = r;
  }
  return inside;
}

/** The land's corners: where each is, and what it tells the ground's look. */
interface Corners { at: Float32Array; ways: Float32Array; told: Float32Array; also: Float32Array }

const _road: Beside = { off: 0, along: 0, high: 0 }, _stream: Beside = { off: 0, along: 0, high: 0 };

function* corners(): Generator<void, Corners> {
  const count = (ROUND + 1) * (OUT + 1);
  const at = new Float32Array(count * 3), ways = new Float32Array(count * 3), told = new Float32Array(count * 4), also = new Float32Array(count * 2);
  const walls = Array.from({ length: ROUND + 1 }, (_, k) => underWall((TAU * k) / ROUND));
  for (let row = 0; row <= OUT; row++) {
    if (row % 8 === 7) yield;
    for (let k = 0; k <= ROUND; k++) {
      const way = (TAU * k) / ROUND, r = walls[k] * (EDGE / walls[k]) ** (row / OUT);
      const [x, z] = [LAND.x + Math.sin(way) * r, LAND.z + Math.cos(way) * r];
      at.set([x, landHigh(x, z), z], (row * (ROUND + 1) + k) * 3);
    }
  }
  yield;
  const index = (row: number, k: number): number => (Math.min(OUT, Math.max(0, row)) * (ROUND + 1) + ((k + ROUND) % ROUND)) * 3;
  const high = (row: number, k: number): number => at[index(row, k) + 1];
  for (let row = 0; row <= OUT; row++) {
    if (row % 12 === 11) yield;
    for (let k = 0; k <= ROUND; k++) {
      const [out, back, left, right] = [index(row + 1, k), index(row - 1, k), index(row, k - 1), index(row, k + 1)];
      const [ax, ay, az] = [at[out] - at[back], at[out + 1] - at[back + 1], at[out + 2] - at[back + 2]];
      const [bx, by, bz] = [at[right] - at[left], at[right + 1] - at[left + 1], at[right + 2] - at[left + 2]];
      let [nx, ny, nz] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
      const long = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1);
      [nx, ny, nz] = [nx / long, ny / long, nz / long];
      const corner = row * (ROUND + 1) + k;
      ways.set([nx, ny, nz], corner * 3);
      const [x, y, z] = [at[corner * 3], at[corner * 3 + 1], at[corner * 3 + 2]];
      // (a hollow is darker than the rise beside it: less of the sky is seen from it)
      const wide = Math.hypot(bx, bz) * 0.5;
      let hollow = 0;
      for (const step of [2, 5]) {
        const around = (high(row + step, k) + high(row - step, k) + high(row, k + step) + high(row, k - step)) / 4;
        hollow += (around - y) / (wide * step);
      }
      // (none of the road under the slide)
      const road = roadBy(x, z, _road).off * (1 + slidAt(x, z) * 9);
      // (a road's side is told by the sign, which turns over midway between the two: no road there)
      also.set([1 - eased((Math.abs(road) - 4) / 2.5), dugAt(x, z)], corner * 2);
      const wet = Math.min(Math.max(0, Math.abs(stream.beside(x, z, _stream).off) - 1.6), Math.max(0, -inTarn(x, z)) * TARN.wide);
      told.set([
        0.5 + 0.5 * Math.min(1, Math.max(-1, road / TOLD.road)),
        woodsAt(x, z, y, Math.sqrt(1 - ny * ny) / Math.max(0.05, ny)),
        Math.min(1, wet / TOLD.water),
        Math.min(1, Math.max(0, 0.72 - hollow * 0.8)),
      ], corner * 4);
    }
  }
  return { at, ways, told, also };
}

/** The land laid. */
export function* sheet(parent: Node, mats: CastleMats): Generator<void> {
  const { at, ways, told, also } = yield* corners();
  const wide = ROUND / PIECES;
  for (let part = 0; part < PIECES; part++) {
    yield;
    const count = (wide + 1) * (OUT + 1);
    const own = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: new Float32Array(count * 4) };
    for (let row = 0; row <= OUT; row++) {
      const from = row * (ROUND + 1) + part * wide, to = row * (wide + 1);
      own.position.set(at.subarray(from * 3, (from + wide + 1) * 3), to * 3);
      own.normal.set(ways.subarray(from * 3, (from + wide + 1) * 3), to * 3);
      own.uv.set(also.subarray(from * 2, (from + wide + 1) * 2), to * 2);
      own.color.set(told.subarray(from * 4, (from + wide + 1) * 4), to * 4);
    }
    const faces: number[] = [];
    const hidden = (corner: number): boolean => insideRing(own.position[corner * 3], own.position[corner * 3 + 2], -0.05);
    for (let row = 1; row <= OUT; row++) {
      for (let k = 1; k <= wide; k++) {
        const four = [(row - 1) * (wide + 1) + k - 1, (row - 1) * (wide + 1) + k, row * (wide + 1) + k, row * (wide + 1) + k - 1];
        // (none of it inside the walls: it lies higher outside them than the lower ward does within)
        if (four.every(hidden)) continue;
        // (split the way that bends less, or a ridge is a saw)
        const height = (corner: number): number => own.position[four[corner] * 3 + 1];
        if (Math.abs(height(0) - height(2)) < Math.abs(height(1) - height(3))) faces.push(four[0], four[2], four[1], four[0], four[3], four[2]);
        else faces.push(four[0], four[3], four[1], four[1], four[3], four[2]);
      }
    }
    const cut = cutHighland(own, faces);
    const place = (surface: typeof own & { faces: number[] }, joined?: boolean) => {
      const made = new Geometry();
      made.setAttribute('position', new Attribute(surface.position, 3));
      made.setAttribute('normal', new Attribute(surface.normal, 3));
      made.setAttribute('uv', new Attribute(surface.uv, 2));
      made.setAttribute('color', new Attribute(surface.color, 4));
      made.setIndex(new Attribute(new Uint32Array(surface.faces), 1));
      const node = piece(parent, 'land');
      node.userData.mergeApart = true;
      if (joined !== undefined) node.userData.roadPart = joined;
      put(node, made, mats.highland, 0, 0, 0).castShadow = false;
    };
    place({ ...own, faces }, cut ? false : undefined);
    if (cut) place(cut, true);
  }
}

