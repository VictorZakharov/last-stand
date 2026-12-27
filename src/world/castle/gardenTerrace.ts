// Garden masonry and collision shapes shared by the worker and the stepped page build.
import type { WardSpot } from '../../data/castle';
import { bedPieces, byFountain, HEDGE_LINE, RAIL_LINE } from '../../data/castleGarden';
import { COURT } from '../../data/castlePlan';
import { Mat4, Node, Outline, Vec2, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { piece, standing } from '../solids';
import { balustrade, newel, RAIL } from './balustrade';
import { plinth, rotunda } from './gardenStone';
import { at, type Yard } from './kit';
import type { Raising } from './raising';
import { stoneKnight } from './warden';

/** the beds' low hedges and the garden's tall one: height and thickness (m) */
export const EDGING = { high: 0.42, thick: 0.3 };
export const TALL = { high: 2.3, thick: 1.15 };
/** The upright slab standing on `corners` (convex, in the ward's frame), `tall` over the garden's ground (m): what keeps a body
 *  off. It runs from the lower ward's level, as all that's met does. */
function slab(corners: readonly WardSpot[], tall: number): Geometry {
  return shapes.extrude(new Outline(corners.map(([x, z]) => new Vec2(x, -z))), { depth: tall + COURT, bevelEnabled: false }).rotateX(-Math.PI / 2);
}

// (each line's outward side, a corner's between its two stretches', so what's laid out from it has no gap)
export const outwards = (line: readonly WardSpot[], by: number): WardSpot[] => line.map(([x, z], k) => {
  const [ax, az] = line[Math.max(0, k - 1)], [bx, bz] = line[Math.min(line.length - 1, k + 1)];
  const long = Math.hypot(bx - ax, bz - az);
  return byFountain(x + ((bz - az) / long) * by, z - ((bx - ax) / long) * by);
});

export function* terrace(yard: Yard, ward: Pick<Raising, 'solids'>): Generator<void> {
  const { group, mats, obstacles } = yard;
  rotunda(yard);
  yield;
  const shut = (name: string, line: readonly WardSpot[], tall: number): void => {
    const inner = outwards(line, 0), outer = outwards(line, 1.6);
    for (let k = 1; k < line.length; k++) {
      ward.solids.push({ name, at: new Mat4(), aloft: false, geometry: slab([inner[k - 1], inner[k], outer[k], outer[k - 1]], tall) });
    }
  };
  shut('garden hedge', HEDGE_LINE, TALL.high);
  const rail = piece(group, 'garden balustrade');
  const posts = outwards(RAIL_LINE, 0.16);
  for (const [k, [x, z]] of posts.entries()) {
    newel(rail, mats, x, 0, z);
    if (k) balustrade(rail, mats, new Vec3(posts[k - 1][0], 0, posts[k - 1][1]), new Vec3(x, 0, z));
    yield;
  }
  shut('garden balustrade', RAIL_LINE, RAIL.high);
  for (const corners of bedPieces()) ward.solids.push({ name: 'garden bed', at: new Mat4(), aloft: false, geometry: slab(corners, EDGING.high) });
  // --- the statues, on plinths ---
  for (const [east, south, tall] of [[0, -15.7, 1.45], [-6.6, -12.75, 1.05], [6.6, -12.55, 1.05]]) {
    const [x, z] = byFountain(east, south);
    yield;
    const node = at(yard, 'warden statue', x, z, Math.atan2(-east, -south));
    plinth(node, mats);
    const figure = new Node();
    figure.position.y = 0.85;
    figure.scale.setScalar(tall);
    node.add(figure);
    stoneKnight(figure, mats, east === 0 ? 'warden' : east > 0 ? 'shield' : 'lantern');
    standing(node, group, obstacles, { one: true });
  }
}
