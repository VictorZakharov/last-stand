// What a room cuts of what it builds, once the fight no longer reads it: a battleground's geometry kept as its places
// (`placesAlone`), and each foe as it first steps stripped of what it draws alone (`cutNewFoes`): its geometry's
// drawn attributes, and its rigid parts that nothing names. `cutNothing` turns every cut off: `lab fight` fights a room
// so beside its twin, and the two must come to the same fight (what's cut was never read).
import { Geometry, Mesh, Node, SkinnedMesh } from '../engine/api/index.ts';
import { G } from '../state';
import type { Biome } from '../world/props';
import type { Enemy } from '../entities/enemy';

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

/** what a foe's geometry has that's drawn alone: its skinned parts keep their bones' indices and weights, which a
 *  ray meeting the body poses from (`hullHit`) */
const DRAWN_ONLY = ['normal', 'uv', 'uv1', 'color', 'tangent'];
/** the foes already cut (a kind's geometry is shared, so its first foe strips it for all) */
const cut = new WeakSet<Node>();

/** Every part a foe's model names: its own fields (its tip, its head, its joints...) and what any of its parts' user
 *  data holds, a level into lists and records. A part named is read by something, so it's kept. */
function namedParts(enemy: Enemy): Set<Node> {
  const named = new Set<Node>();
  const take = (value: unknown, depth = 0): void => {
    if (value instanceof Node) named.add(value);
    else if (depth > 0 || !value || typeof value !== 'object') return;
    else for (const inner of Object.values(value)) take(inner, depth + 1);
  };
  for (const value of Object.values(enemy.builtModel)) take(value);
  enemy.builtModel.root.traverse((part) => {
    for (const value of Object.values(part.userData)) take(value);
  });
  return named;
}

/** A foe's rigid parts no one names and nothing hangs from (its eyes, its maw, the spikes on its bones), taken off
 *  their joints: drawn alone, and a node of three's scene graph each (its vectors, matrices and closures). Its skinned
 *  body stays, its joints posed as ever. A boss keeps all of its: what it throws and raises is pooled in its model. */
function rigidPartsOff(enemy: Enemy): void {
  if (enemy.boss) return;
  const named = namedParts(enemy);
  const off: Mesh[] = [];
  enemy.builtModel.root.traverse((part) => {
    const mesh = part as Mesh;
    if (!mesh.isMesh || (mesh as SkinnedMesh).isSkinnedMesh || mesh.children.length) return;
    if (named.has(mesh) || Object.keys(mesh.userData).length) return;
    off.push(mesh);
  });
  for (const mesh of off) mesh.removeFromParent();
}

/** Each foe new to the fight cut of what it draws alone: its kind's normals and uvs (some 1.5 MB of a room's buffers
 *  a kind), and its rigid parts (`rigidPartsOff`). */
export function cutNewFoes(): void {
  if (!cutting) return;
  for (const enemy of G.enemies) {
    if (cut.has(enemy.obj)) continue;
    cut.add(enemy.obj);
    // (stripped before its parts come off: one held still by its animation keeps its geometry)
    enemy.obj.traverse((object) => {
      const geometry = (object as Mesh).geometry as Geometry | undefined;
      for (const name of DRAWN_ONLY) if (geometry?.attributes[name]) geometry.deleteAttribute(name);
    });
    rigidPartsOff(enemy);
  }
}
