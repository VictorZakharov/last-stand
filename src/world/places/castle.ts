// The Wayfarer's Arch on the village's green, the temporary way up to Highwarden (data/castle.ts `VILLAGE_ARCH`, its
// object data/places/castle.ts; built with the village's other places by world/places.ts). It brings no point light:
// the village has as many as a place may (arena.ts' `checkLights`), so its glass and its swirl shine by themselves.
// It stands there whether the castle is on or not (from the owner: "lets keep the portal there for both enabled and
// disabled beta feature, but portal should be off if disabled"): dark while it's off, lit as it's switched on.
import { betaOn } from '../../core/betaFeatures';
import { VILLAGE_ARCH } from '../../data/castle';
import { archObstacles, buildArch } from '../castle/arch';
import { keepApart } from '../rooms';
import type { PlaceKit } from '../placeKit';

/** The arch built on the green. */
export function build({ scene, M, obstacles, updaters }: PlaceKit): void {
  const arch = buildArch(scene, { timber: M.freeTimber, iron: M.freeBrass }, ['Highwarden', 'till the road is dug'],
    updaters, () => betaOn('castle'));
  arch.position.set(VILLAGE_ARCH.x, 0, VILLAGE_ARCH.z);
  arch.rotation.y = VILLAGE_ARCH.facing;
  arch.updateMatrixWorld(true);
  keepApart(arch, true);
  obstacles.push(...archObstacles(VILLAGE_ARCH));
}
