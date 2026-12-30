// A hero's pose as plain numbers, so a copy of him posed in a worker (`pose.worker.ts`) is laid onto the page's own
// model a frame later (`entities/poseApart.ts`). Both sides build the same model from the same class, head and gear,
// so their nodes, listed in the same walk, match one for one; a pose is each node's place, turn, size and whether it's
// shown, and the arrays the pose wrote of its geometries (a skirt's cloth, a bow's limbs), each sent as it changed.
// Worker-safe: loads nothing of the page (`npm run check:worker-imports` holds `pose.worker.ts`).
import type { Attribute, Mesh, Node } from '../../engine/api/index.ts';

import { NODE_NUMBERS, type PoseParts as Rig, type PackedPose } from '../../engine/pkg/bulwark.js';
export { layPose, packPose, poseBuffers, poseFits, NODE_NUMBERS, type PackedPose } from '../../engine/pkg/bulwark.js';

/** The engine's ordered pose streams on this game's scene nodes. */
export type PoseParts = Rig<Node, Attribute>;

/** Whether a node is a mesh (its geometry's attributes may be written by a pose). */
const isMesh = (node: Node): node is Mesh => (node as unknown as Partial<Mesh>).isMesh === true;

/** Every attribute a pose may write: one the model marks as rewritten (`setUsage`, a dynamic usage), once each. */
function writtenAttributes(nodes: readonly Node[]): Attribute[] {
  const found = new Set<Attribute>();
  for (const node of nodes) {
    if (!isMesh(node)) continue;
    const attributes = node.geometry.attributes as Record<string, Attribute>;
    for (const name of Object.keys(attributes)) {
      const attribute = attributes[name];
      if (attribute.usage !== STATIC) found.add(attribute);
    }
  }
  return [...found];
}

/** three's static draw usage, the attributes' default (`material/constants.ts`) */
const STATIC = 35044;

/** The parts of the model under `root` a pose is read from or laid onto: all but what's put on him on the page alone
 *  (`userData.unposed`: his grown head, which his mirror has none of). */
export function poseParts(root: Node): PoseParts {
  const nodes: Node[] = [];
  const gather = (node: Node): void => {
    if (node.userData.unposed) return;
    nodes.push(node);
    for (const child of node.children) gather(child);
  };
  gather(root);
  const attributes = writtenAttributes(nodes);
  return { nodes, attributes, versions: attributes.map((attribute) => attribute.version) };
}

/** Each node of `parts` by a name: its joint's (`joints`: a model's, by key) or its own, else its kind, under the
 *  nearest named node over it, a mesh with its vertices' count. */
export function nodeNames(parts: PoseParts, joints: object | undefined): string[] {
  const named = new Map<Node, string>();
  for (const [key, value] of Object.entries(joints ?? {})) {
    if (value && typeof (value as Node).traverse === 'function') named.set(value as Node, key);
  }
  const root = parts.nodes[0];
  return parts.nodes.map((node) => nameOf(node, named, root));
}

/** A node's name (`named`), else its kind, under the nearest named node over it up to `root`. */
function nameOf(node: Node, named: Map<Node, string>, root: Node): string {
  const own = (each: Node): string => named.get(each) || each.name;
  // (none over the root: what holds him differs, the page's scene and the worker's copy)
  let over = node === root ? null : node.parent;
  while (over && !own(over) && over !== root) over = over.parent;
  const vertices = isMesh(node) ? ` (${node.geometry.attributes.position?.count ?? 0})` : '';
  return `${over ? own(over) : '-'}/${own(node) || node.type}${vertices}`;
}

/** How far apart two poses of the same parts are: the largest difference of any number, and where it is. */
export function poseApartBy(parts: PoseParts, a: PackedPose, b: PackedPose, names?: string[]): { most: number; where: string } {
  let most = 0;
  let where = '';
  const nodes = Math.min(a.nodes.length, b.nodes.length);
  if (a.nodes.length !== b.nodes.length) return { most: Infinity, where: `${a.nodes.length} numbers to ${b.nodes.length}` };
  for (let i = 0; i < nodes; i++) {
    const apart = Math.abs(a.nodes[i] - b.nodes[i]);
    if (!(apart <= most)) {
      most = Number.isNaN(apart) ? Infinity : apart;
      const index = Math.floor(i / NODE_NUMBERS);
      const node = parts.nodes[index];
      where = `node ${index} (${names?.[index] ?? (node?.name || node?.type || '?')}) number ${i % NODE_NUMBERS}`;
    }
  }
  const writtenB = new Map(b.written.map((each) => [each.at, each.array as Float32Array]));
  for (const each of a.written) {
    const other = writtenB.get(each.at);
    const mine = each.array as Float32Array;
    if (!other) {
      most = Infinity;
      where = `attribute ${each.at} written on one side alone`;
      continue;
    }
    for (let i = 0; i < mine.length; i++) {
      const apart = Math.abs(mine[i] - other[i]);
      if (!(apart <= most)) {
        most = Number.isNaN(apart) ? Infinity : apart;
        where = `attribute ${each.at} number ${i}`;
      }
    }
  }
  return { most, where };
}
