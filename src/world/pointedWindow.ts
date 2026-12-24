// A pointed window seen from inside (`House.windows` with `pointed`; the library's, whose outside has them:
// libraryHouse.ts), in its wall's hole (world/rooms.ts `shell`): the wall filled in round its point, its leaded glass,
// a stone surround struck as the outside's is, two bars and a deep sill.
import { type Geometry, type LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { outlineOf } from './houseRoof';
import type { Mats } from './rooms';

/** the wall's thickness (`WALL_THICK` in rooms.ts, which imports this), the stone round it: how broad and how far out */
const THICK = 0.3, ROUND = { wide: 0.13, out: 0.07 }, STEPS = 8;

/** How much of a pointed window's height its point is, over its straight sides: struck from one side's top to the
 *  other's, `half` its half width. */
export const pointHigh = (half: number): number => half * Math.sqrt(3);

/** The right half of the arch of a window `half` wide each way, from its foot at the sides' top to its point. */
function archOf(half: number, spring: number): [number, number][] {
  return Array.from({ length: STEPS + 1 }, (_, k) => {
    const turn = (k / STEPS) * (Math.PI / 3);
    return [-half + Math.cos(turn) * half * 2, spring + Math.sin(turn) * half * 2];
  });
}

/** `geometry`'s texture laid once over its width and height. */
export function onePane(geometry: Geometry): Geometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!, at = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (at.getX(k) - min.x) / (max.x - min.x), (at.getY(k) - min.y) / (max.y - min.y));
  return geometry;
}

/** A pointed window in wall frame `side` at `x`, from `low` to its point at `high`. `plastered`: lays a piece of the
 *  wall's plaster, standing at (x, y) of the wall, on the wall's own texture. */
export function pointedWindow(side: Node, M: Mats, x: number, low: number, high: number, half: number,
  plastered?: (geometry: Geometry, x: number, y: number) => void): void {
  const spring = high - low - pointHigh(half), arch = archOf(half, spring), tall = high - low;
  const put = (geometry: Geometry, material: LitMaterial, z: number): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, low, z);
    mesh.castShadow = mesh.receiveShadow = true;
    side.add(mesh);
    return mesh;
  };
  const block = (wide: number, long: number, deep: number, px: number, py: number, z: number, turn = 0, m = M.hearthStone): void => {
    const mesh = put(shapes.box(wide, long, deep), m, z);
    mesh.position.x += px;
    mesh.position.y += py;
    mesh.rotation.z = turn;
  };
  // the wall either side of its point, filled in
  for (const s of [-1, 1]) {
    const corner = [...arch.map(([ax, ay]): [number, number] => [s * ax, ay]), [s * half, tall] as [number, number]];
    if (s < 0) corner.reverse();
    const filled = shapes.extrude(outlineOf([...corner, corner[0]]), { depth: THICK, bevelEnabled: false });
    plastered?.(filled, x, low);
    put(filled, M.plaster, -THICK).castShadow = false;
  }
  const left = arch.slice(0, -1).reverse().map(([ax, ay]): [number, number] => [-ax, ay]);
  const pane = put(onePane(shapes.extrude(outlineOf([[-half, 0], [half, 0], ...arch, ...left, [-half, 0]]), { depth: 0.03, bevelEnabled: false })),
    M.glass, -THICK / 2 - 0.015);
  pane.castShadow = false;
  const { wide, out } = ROUND;
  for (const s of [-1, 1]) {
    block(wide, spring, out, s * (half + wide / 2), spring / 2, out / 2);
    for (let k = 0; k < STEPS; k++) {
      const [x0, y0] = arch[k], [x1, y1] = arch[k + 1], turn = Math.atan2(x0 - x1, y1 - y0);
      const [cx, cy] = [(x0 + x1) / 2 + (Math.cos(turn) * wide) / 2, (y0 + y1) / 2 + (Math.sin(turn) * wide) / 2];
      block(wide, Math.hypot(x1 - x0, y1 - y0) + 0.04, out + (k & 1) * 0.004, s * cx, cy, out / 2, s * turn);
    }
  }
  // (its upright runs to the point, its bars across short of the stone)
  block(0.045, tall - 0.04, 0.05, 0, tall / 2 - 0.02, -THICK / 2 + 0.03, 0, M.iron);
  for (const y of [spring * 0.36, spring * 0.92]) block(half * 2, 0.03, 0.04, 0, y, -THICK / 2 + 0.03, 0, M.iron);
  block(half * 2 + wide * 2 + 0.12, 0.09, 0.22, 0, -0.045, 0.08);
}
