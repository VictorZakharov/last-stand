// The Hollow Colossus's joints: the Brute's, and a ring round it with a shard on each spoke. Apart from its pieces, which
// the fight's server never loads (headless/swap/entities/models/form/lay.ts).
import type { Material, Node } from '../../../../../engine/api/index.ts';
import { joint } from '../../../rig';
import { bruteRig, type BruteRig } from '../../brute/rig';

export interface ColossusRig extends BruteRig { orbitRing: Node; orbiters: Node[] }

const SHARDS = 6;

export function colossusRig(skin: Material): ColossusRig {
  const rig = bruteRig(skin);
  // (its shackles wider than the Brute's, their chains out with them)
  for (const [first] of rig.chains)
    first.position.set(first.position.x * 1.42, first.position.y, first.position.z * 1.3);
  const orbitRing = joint(rig.j.root, 0, 1.4, 0);
  const orbiters = Array.from({ length: SHARDS }, (_, k) => {
    const spoke = joint(orbitRing);
    spoke.rotation.y = (k / SHARDS) * Math.PI * 2;
    return joint(spoke, 0.95, 0, 0);
  });
  return { ...rig, orbitRing, orbiters };
}
