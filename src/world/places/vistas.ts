// What the watchtowers look out on (data/vistas.ts), each its own file's in world/vistas/: a lake with old stones on its
// island, a keep fallen in on its hill, a windmill turning over its strips of field, and an aqueduct broken in its
// middle with a beacon burning past it; and round them all the country they stand in. Seen from some forty metres off
// and never walked to, so each is one mesh in the houses' one grain, standing round nothing (from Kenneth: "add more
// detail for the background stuff, that archer towers are looking at, they need more work").
import { Node } from '../../engine/api/index.ts';
import { VISTAS, type Vista } from '../../data/vistas';
import { TOWERS } from '../../data/watchtowers';
import { mulberry } from '../../util';
import { Blocks, type HouseMats } from '../houseKit';
import type { PlaceKit } from '../placeKit';
import { arches } from '../vistas/arches';
import { keep } from '../vistas/keep';
import { lake } from '../vistas/lake';
import { buildLand } from '../vistas/land';
import { mill } from '../vistas/mill';
import { readPastures } from '../vistas/pasture';

const BUILDS: Record<Vista, (b: Blocks, H: HouseMats, rng: () => number, kit: PlaceKit) => void> = { arches, keep, lake, mill };

export function build(kit: PlaceKit): void {
  const H = kit.M.house;
  buildLand(kit.scene, H);
  TOWERS.forEach((tower, k) => {
    const { what, out } = VISTAS[tower.id], node = new Node();
    node.name = `vista ${what}`;
    // (each merged by itself, so that only what's looked at is drawn)
    node.userData.mergeApart = true;
    node.position.set(tower.x - Math.sin(tower.turn) * out, 0, tower.z - Math.cos(tower.turn) * out);
    node.rotation.y = tower.turn;
    kit.scene.add(node);
    BUILDS[what](new Blocks(node), H, mulberry(1300 + k * 9), kit);
  });
  readPastures();
}
