// The Bell-Warden, the Ossuary Cantor's guard: a great old bell of bronze, split up its front with a pale light in it.
import type { Node, Geometry } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { litAt } from '../../../form/eyes';
import { tinted, type Piece, type Pieces } from '../../../form/pieces';
import { castBell, drips, splitEdges, splitLight } from './bronze';
import * as relief from './relief';
import { BELL, bellRig, type BellRig } from './rig';

/** Its clapper: a pearl of light, brightest where it faces up and ahead and shaded round to its far side. */
function pearl(): Geometry {
  const ball = tinted(shapes.sphere(0.3, 20, 14), [0.82, 0.86, 0.95]);
  const { normal, uv } = ball.attributes;
  for (let i = 0; i < normal.count; i++) {
    const facing = normal.getX(i) * -0.35 + normal.getY(i) * 0.25 + normal.getZ(i) * 0.9;
    uv.setXY(i, 0, litAt(0.1 + 0.42 * Math.max(0, facing) ** 1.6 + 0.12 * Math.max(0, -normal.getY(i))));
  }
  return ball.translate(0, -(BELL.high - 0.1), 0);
}

/** Its pieces on `rig`, or for the worker on one of their own. */
export function sculpt({ swing, clap }: BellRig = bellRig()): Pieces {
  const on = (material: string, node: Node, make: () => Geometry): Piece => ({ in: material, on: node, make });
  return {
    bell: on('bronze', swing, castBell),
    drips: on('bronze', swing, drips),
    frieze: on('bronze', swing, relief.frieze),
    wreath: on('bronze', swing, relief.wreath),
    bands: on('bronze', swing, relief.bands),
    crown: on('bronze', swing, relief.crown),
    split: on('moon', swing, splitLight),
    splitEdges: on('bronze', swing, splitEdges),
    rod: on('bronze', clap, () => relief.rod(BELL.high - 0.3)),
    lamp: on('clapper', clap, pearl),
  };
}
