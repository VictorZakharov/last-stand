// Collision geometry stays in the arena. The lab's whole worker also keeps the drawn attributes.
import type { Geometry, Mesh, Node } from '../engine/api/index.ts';
import type { Biome } from '../world/props';

let cutting = true;
/** Every cut here off, for the room built and fought after (`lab fight`'s whole twin). */
export function cutNothing(): void {
  cutting = false;
}

/** Every geometry under `group` and of `wall`'s parts (some its own copies) kept as its corners' places and their
 *  order alone: what the fight casts against (the wall as drawn, the props' surfaces: three works a face's normal out
 *  from its corners), its normals, uvs and colours drawn alone. */
export function placesAlone(group: Node, wall: Biome['wall']): void {
  if (!cutting) return;
  const geometries = wall.geometries();
  group.traverse((object) => {
    const geometry = (object as Mesh).geometry as Geometry | undefined;
    if (geometry?.attributes) geometries.add(geometry);
  });
  for (const geometry of geometries) {
    for (const name of Object.keys(geometry.attributes)) if (name !== 'position') geometry.deleteAttribute(name);
    for (const name of Object.keys(geometry.morphAttributes)) delete geometry.morphAttributes[name];
  }
}
