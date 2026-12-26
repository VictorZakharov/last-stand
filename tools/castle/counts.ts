// What the castle is made of, in numbers: its triangles by piece, its lights, and its sets of instances.
import type { InstancedMesh, Mesh, Node } from '../../src/engine/api/index.ts';
import type { Room } from '../../src/world/rooms';
import { countsOf } from '../lab/page/studio';

/** The folk's and the beasts' triangles by what they're a part of, the heaviest few. */
function heaviest(group: Node): Record<string, number> {
  const kinds: Record<string, number> = {};
  group.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const { index, attributes } = mesh.geometry;
    const kind = `${mesh.name || mesh.parent?.name || 'unnamed'}`.replace(/\d+/g, '');
    kinds[kind] = (kinds[kind] ?? 0) + (index ?? attributes.position).count / 3;
  });
  return Object.fromEntries(Object.entries(kinds).sort((one, other) => other[1] - one[1]).slice(0, 9));
}

/** The plants and other instances, each set's count and its shape's vertices: the engine culls them one by one. */
export function instanceSets(group: Node): string[] {
  const sets: [number, string][] = [];
  group.traverse((node) => {
    const mesh = node as InstancedMesh;
    if (!mesh.isInstancedMesh) return;
    const shape = mesh.geometry.attributes.position.count;
    const place = mesh.position.toArray().map((n) => n.toFixed(1)).join(', ');
    const within = mesh.parent?.name || 'the place';
    sets.push([mesh.count, `${mesh.count} x ${shape} vertices  ${mesh.name || 'unnamed'} at ${place}, in ${within}`]);
  });
  const total = sets.reduce((sum, [count]) => sum + count, 0);
  return [`${total} instances`, ...sets.sort((one, other) => other[0] - one[0]).map(([, said]) => said)];
}

/** What the ward is made of: its triangles and meshes and how many lights it has. */
export function placeCounts(room: Room): Record<string, number> {
  let lit = 0;
  let casting = 0;
  room.group.traverse((node) => {
    if (!(node as { isPointLight?: boolean }).isPointLight) return;
    lit++;
    if (node.castShadow) casting++;
  });
  return { ...countsOf(room.group), ...heaviest(room.group), lights: lit, casting, obstacles: room.obstacles.length };
}
