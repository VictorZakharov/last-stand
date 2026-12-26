// The training yard's dressing (its layout data/yardDressing.ts, its painted sheet world/yardPicture.ts):
// Pure geometry, shadow baking, solid rasterization and merging live in `yardCore.ts` and run off-thread in
// `villagePrebuild.worker.ts` during boot; this module binds the yard's live materials (`flagLook`) and attaches its
// prebuilt group, wall and obstacles (falling back to synchronous `buildYardCoreSteps` when no worker ran).
import { DoubleSide, LitMaterial, Mat4, type Material, type Mesh, type Texture } from '../../engine/api/index.ts';
import { seeThrough } from '../../core/seeThrough';
import { pbrMaterialMaps, wood } from '../../core/textures';
import { rustLook } from '../../engine/custom';
import { flagLook } from '../../engine/looks/flag';
import type { PlaceKit } from '../placeKit';
import { FLAGS_AT, yardPicture } from '../yardPicture';
import { buildYardCoreSteps, DRESSING, YARD_FLAG, type BuiltYard, type YardLooks, type YardMatKey } from '../yardCore';
import { keepYardWood } from '../yardFence';
import { takePrebuiltYard } from '../villagePrebuild';

export { DRESSING };

const IDENTITY = new Mat4();

function looks(map: Texture): YardLooks {
  return {
    wood: seeThrough(new LitMaterial({ ...pbrMaterialMaps(wood(), 1, 1), vertexColors: true }), 'prop'),
    painted: seeThrough(new LitMaterial({ map, vertexColors: true, roughness: 0.92 }), 'prop'),
    flag: rustLook(
      seeThrough(new LitMaterial({ map, vertexColors: true, roughness: 0.9, side: DoubleSide }), 'prop'),
      flagLook({ ...FLAGS_AT, long: YARD_FLAG.long, wide: YARD_FLAG.wide }),
    ),
  };
}

/** The dressing built into the yard, unpacked from the boot worker when available else built in slices on the page. */
export function* buildSteps(kit: PlaceKit): Generator<void, void, undefined> {
  const prebuilt = takePrebuiltYard();
  let built: BuiltYard;
  if (prebuilt) {
    built = prebuilt.built;
    const look = looks(prebuilt.yardMap);
    const swap = (m: Material): Material => {
      const key = m.userData?.yardMatKey as YardMatKey | undefined;
      return key ? look[key] : m;
    };
    built.root.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh) return;
      if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(swap);
      else if (mesh.material) mesh.material = swap(mesh.material);
    });
    for (const o of built.obstacles) {
      if (!o.drawn) continue;
      for (const node of o.drawn) {
        const mesh = node as Mesh;
        if (mesh.isMesh && !Array.isArray(mesh.material)) mesh.material = swap(mesh.material);
      }
    }
  } else {
    built = yield* buildYardCoreSteps(looks(yardPicture()));
  }
  keepYardWood(built.fence);
  kit.scene.add(built.root);
  kit.wall.take(built.wall, IDENTITY);
  kit.obstacles.push(...built.obstacles);
}

/** The dressing built into the yard. */
export function build(kit: PlaceKit): void {
  for (const _ of buildSteps(kit)) { /* run synchronously */ }
}
