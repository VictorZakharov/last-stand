// The keep's leaded windows: each its stone case, its emblem's glass (glass.ts) and the iron the leads are tied to.
import { UPPER } from '../../data/castleKeep';
import { floats, type Geometry, type LitMaterial, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fine } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { windowCase } from './stonework';
import { opening } from './wallwork';

/** where the saddle bars cross a light, shares of its height, clear of the emblem in its middle */
const BARS = [0.215, 0.707];

/** A window in a wall's face (z = 0, the room to +z), its emblem its room's (`of`: the wall that says which, or the emblem's own number, glass.ts). */
export function leadedWindow(wall: Node, mats: CastleMats, x: number, y: number, half: number, high: number, glass: LitMaterial,
  of: string | number = wall.name): void {
  windowCase(wall, mats, x, y, half, high);
  fine(add(wall, glaze(opening(half, high), of, x, half, high, y > UPPER.top), glass, x, y, 0.024));
  for (const share of BARS) fine(add(wall, shapes.box(half * 2, 0.018, 0.018), mats.iron, x, y + share * (high + half), 0.038));
}

/** A light's shape glazed with its room's emblem by the `wall` it's in, or with the emblem of a number (`symbols`). */
export function glaze(shape: Geometry, wall: string | number, x: number, half: number, high: number, upper: boolean): Geometry {
  const north = wall === 'keep north', south = wall === 'keep south';
  const westWing = north ? x < 0 : south ? x > 0 : wall === 'keep west';
  const northWing = north || (!south && (westWing ? x > 0 : x < 0));
  const hall = (north || south) && Math.abs(x) < 6;
  const cell = typeof wall === 'number' ? wall : hall ? 0 : (upper ? 5 : 1) + (westWing ? 0 : 1) + (northWing ? 0 : 2);
  const positions = shape.attributes.position, uv = new Float32Array(positions.count * 2);
  for (let i = 0; i < positions.count; i++) {
    const u = 0.5 + 0.484 * positions.getX(i) / half;
    const v = 0.01 + 0.98 * positions.getY(i) / (high + half);
    uv[i * 2] = (cell % 3 + u) / 3;
    uv[i * 2 + 1] = (2 - Math.floor(cell / 3) + v) / 3;
  }
  shape.setAttribute('uv', floats(uv, 2));
  return shape;
}
