// The Bell-Warden's joints: what bobs and sways (`hover`), what swings about the bell's crown (`swing`) and what hangs
// inside it (`clap`).
import { Node, type Geometry } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { joint } from '../../../rig';

/** the bell: its lip's radius and its height; how high its crown floats (m: its lip at a hero's waist) */
export const BELL = { lip: 1.62, high: 4.6, crown: 5.5 };

export interface BellRig {
  root: Node;
  hover: Node;
  swing: Node;
  clap: Node;
  stand: () => { on: Node; geometry: Geometry }[];
}

/** Its joints on a root of their own, at rest. */
export function bellRig(): BellRig {
  const root = new Node();
  const hover = joint(root, 0, 0, 0);
  const swing = joint(hover, 0, BELL.crown, 0);
  const clap = joint(swing, 0, -0.3, 0);
  const { lip, high } = BELL;
  const stand = (): { on: Node; geometry: Geometry }[] => [
    { on: swing, geometry: shapes.cylinder(lip * 0.5, lip * 0.6, high * 0.72, 12).translate(0, -high * 0.36, 0) },
    { on: swing, geometry: shapes.cylinder(lip * 0.6, lip, high * 0.28, 12).translate(0, -high * 0.86, 0) },
  ];
  return { root, hover, swing, clap, stand };
}
