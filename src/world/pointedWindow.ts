// A pointed window seen from inside (`House.windows` with `pointed`; the library's, whose outside has them:
// libraryHouse.ts), in its wall's hole (world/rooms.ts `shell`): the wall filled in round its point, its leaded glass, a
// surround of dressed stones (dressedStone.ts) splayed in to it, its iron bars and a deep sill that sheds to the room.
import { type Geometry, type LitMaterial, Mesh, type Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { type Arch, archEdge, archRise, DRESSED, dressedStone, Mason, type Section } from './dressedStone';
import { outlineOf } from './houseRoof';
import type { Mats } from './rooms';

/** the wall's thickness (`WALL_THICK` in rooms.ts, which imports this), and how far in the glass stands (m) */
const THICK = 0.3, GLASS = -0.15;
/** the curve's points a side, for the glass and the wall filled in round it: the stones' own, four of two each */
const STONES = 4, STEPS = 2;
/** the stones round it: out from the wall, a chamfer at their arris, and the splay in to the glass */
const ROUND: Section = [[0.15, -0.02], [0.15, 0.045], [0.125, 0.072], [0.03, 0.072], [-0.028, 0.01], [-0.04, GLASS]];
/** how far from its glass its stones reach either side, a hair short of their edge (m): where a rail along the wall ends */
export const JAMB_STANDS = 0.145;
/** its sill, up from its top at the glass: a slope to a rounded nose, a throat under it */
const SILL: Section = [[-0.13, -0.02], [-0.13, 0.07], [-0.1, 0.12], [-0.045, 0.14], [-0.012, 0.125], [0.014, GLASS]];

/** what lies behind both, a hair within their faces, dark in their joints: the wall's pale plaster showed through them, a
 *  bright line up the point of each arch */
const ROUND_BACKING: Section = [[0.135, -0.02], [0.135, 0.036], [0.119, 0.064], [0.033, 0.064], [-0.023, 0.006], [-0.034, GLASS]];
const SILL_BACKING: Section = [[-0.123, -0.02], [-0.123, 0.066], [-0.096, 0.112], [-0.047, 0.132], [-0.018, 0.118], [0.006, GLASS]];
const BACKING_TONE = [0.16, 0.16] as const;

/** An arch struck from its opposite sides' tops, its point at `high`. */
export const pointedArch = (half: number, high: number): Arch => ({ half, spring: high - archRise({ half, spring: 0, lean: 2 }), lean: 2 });

/** `geometry`'s texture laid once over its width and height. */
export function onePane(geometry: Geometry): Geometry {
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!, at = geometry.attributes.position, uv = geometry.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (at.getX(k) - min.x) / (max.x - min.x), (at.getY(k) - min.y) / (max.y - min.y));
  return geometry;
}

/** A pointed window in wall frame `side` at `x`, its glass from `low` to the point of `arch`. `plastered`: the wall's
 *  hole is a rectangle, to be filled in round the point; it lays a piece of the wall's plaster, its origin at (x, 0) of
 *  the wall, on the wall's own texture. */
export function pointedWindow(side: Node, M: Mats, x: number, low: number, arch: Arch, plastered?: (geometry: Geometry, x: number, y: number) => void): void {
  const { half, spring } = arch, high = spring + archRise(arch), edge = archEdge(arch, STONES * STEPS);
  const put = (geometry: Geometry, material: LitMaterial, z: number): Mesh => {
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, 0, z);
    side.add(mesh);
    return mesh;
  };
  if (plastered) for (const s of [-1, 1]) {
    const corner = [...edge.map(([ax, ay]): [number, number] => [s * ax, ay]), [0, high] as [number, number], [s * half, high] as [number, number]];
    if (s < 0) corner.reverse();
    const filled = shapes.extrude(outlineOf([...corner, corner[0]]), { depth: THICK, bevelEnabled: false });
    plastered(filled, x, 0);
    put(filled, M.plaster, -THICK).receiveShadow = true;
  }
  const left = edge.slice(0, -1).reverse().map(([ax, ay]): [number, number] => [-ax, ay]);
  // (its foot a hair in the sill's stone, and in from the hole's sides, whose plane it lay in under the sill)
  const foot = half - 0.003;
  put(onePane(shapes.extrude(outlineOf([[-foot, low - 0.004], [foot, low - 0.004], ...edge, ...left, [-foot, low - 0.004]]), { depth: 0.03, bevelEnabled: false })), M.glass, GLASS - 0.015)
    .receiveShadow = true;
  const mason = new Mason(Math.round(700 + x * 10 + low * 100), DRESSED, 0.12);
  mason.surround(ROUND, x, low, arch, Math.max(2, Math.round((spring - low) / 0.36)), STONES, STEPS);
  mason.run(SILL, x - half - 0.17, x + half + 0.17, 0.5, (t) => (d, z) => [t, low + d, z]);
  mason.lay(side, dressedStone(M));
  const backing = new Mason(911, BACKING_TONE);
  backing.backing(ROUND_BACKING, x, low, arch, STONES * STEPS);
  backing.run(SILL_BACKING, x - half - 0.16, x + half + 0.16, 9, (t) => (d, z) => [t, low + d, z]);
  backing.lay(side, dressedStone(M)).castShadow = false;
  // (its upright runs to the point, the bars across it into the stone at either side, thinner than it)
  const bar = (wide: number, tall: number, deep: number, y: number): void => {
    const mesh = put(shapes.box(wide, tall, deep), M.iron, GLASS + 0.035);
    mesh.position.y = y;
    mesh.castShadow = true;
  };
  bar(0.03, high - low - 0.02, 0.036, (low + high) / 2 - 0.01);
  for (const up of [0.36, 0.92]) bar(half * 2, 0.024, 0.026, low + (spring - low) * up);
}
