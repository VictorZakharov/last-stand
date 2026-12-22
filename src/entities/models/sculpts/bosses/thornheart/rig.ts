// The Elder Thornheart's joints: the Hulk's, its heart's in the hollow of its chest, and a ring round it with a thorn on
// each spoke. Apart from its pieces, which the fight's server never loads (headless/swap/entities/models/form/lay.ts).
import type { Material, Node } from '../../../../../engine/api/index.ts';
import { joint } from '../../../rig';
import { barkhulkRig, type BarkhulkRig } from '../../barkhulk/rig';

export interface ThornheartRig extends BarkhulkRig { heart: Node; orbitRing: Node; orbiters: Node[] }

const THORNS = 6;
/** its heart's height and how far ahead it is, in its chest's space (m) */
export const HEART = [0.01, 0.255] as const;

export function thornheartRig(skin: Material): ThornheartRig {
  const rig = barkhulkRig(skin);
  // (its head held higher than the Hulk's, clear of the heart its beard hangs down to)
  rig.j.neck.position.set(0, 0.5, 0.15);
  const heart = joint(rig.j.chest, 0, ...HEART);
  const orbitRing = joint(rig.j.root, 0, 1.4, 0);
  const orbiters = Array.from({ length: THORNS }, (_, k) => {
    const spoke = joint(orbitRing);
    spoke.rotation.y = (k / THORNS) * Math.PI * 2;
    return joint(spoke, 1.04, 0, 0);
  });
  return { ...rig, heart, orbitRing, orbiters };
}
