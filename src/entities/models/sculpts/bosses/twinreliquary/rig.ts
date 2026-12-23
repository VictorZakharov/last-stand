// Reliquary's joints: the twins' rig in its own measures, the casket before its chest, and the ring of skulls round it.
import type { Node } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import { joint } from '../../../rig';
import { RELIQUARY, twinRig, type TwinRig } from '../twinslab/rig';

/** where the casket is held at rest on the chest's joint (m: how high, how far ahead), and the skulls that circle the
 *  bearer at its shoulders' height, riding with the casket: how high over its middle, how far behind it their ring's
 *  middle is, and how far out they go (round the casket itself they crowded its roof) */
export const CASKET = { up: 1.0, ahead: 0.85 };
export const SKULLS = 5;
const RING = { up: 0.92, behind: 0.6, out: 1.5 };

export interface ReliquaryRig extends TwinRig { casket: Node; orbit: Node; skulls: Node[] }

export function reliquaryRig(unit = 1): ReliquaryRig {
  const rig = twinRig(RELIQUARY, unit, 1, [0.69, 0.62], 0.79);
  const casket = joint(rig.chest, 0, CASKET.up * unit, CASKET.ahead * unit);
  const orbit = joint(casket, 0, RING.up * unit, -RING.behind * unit);
  const skulls = Array.from({ length: SKULLS }, (_, i) => {
    const turn = (i / SKULLS) * Math.PI * 2;
    return joint(orbit, Math.sin(turn) * RING.out * unit, 0, Math.cos(turn) * RING.out * unit);
  });
  const robe = (): ReturnType<TwinRig['stand']>[number] => (
    { on: rig.body, geometry: shapes.cylinder(
      rig.beltR * 1.2, rig.beltR * 2.1, rig.beltY * 0.85, 10
    ).translate(0, rig.beltY * 0.57, 0) }
  );
  return {
    ...rig, casket, orbit, skulls, nodes: [...rig.nodes, casket, orbit, ...skulls],
    stand: () => [
      ...rig.stand(), robe(),
      { on: casket, geometry: shapes.box(0.68 * unit, 0.62 * unit, 0.46 * unit).translate(0, 0.05 * unit, 0) },
    ],
  };
}
