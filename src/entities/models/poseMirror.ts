// A hero's pose as plain numbers, so a copy of him posed in a worker (`pose.worker.ts`) is laid onto the page's own
// model a frame later (`entities/poseApart.ts`). Both sides build the same model from the same class, head and gear,
// so their nodes, listed in the same walk, match one for one; a pose is each node's place, turn, size and whether it's
// shown, and the arrays the pose wrote of its geometries (a skirt's cloth, a bow's limbs), each sent as it changed.
// Worker-safe: loads nothing of the page (`npm run check:worker-imports` holds `pose.worker.ts`).
import type { Attribute, Mesh, Node } from '../../engine/api/index.ts';

/** the numbers of a node in a pose: its place (3), turn (4), size (3), and 1 shown or 0 hidden */
export const NODE_NUMBERS = 11;

/** What a pose is laid from and onto: a model's nodes in walk order, and the attributes the pose may write. */
export interface PoseParts {
  nodes: Node[];
  attributes: Attribute[];
  /** each attribute's version as last sent or laid */
  versions: number[];
}

/** A hero's pose as plain numbers (structured-cloneable, its arrays transferable). */
export interface PackedPose {
  /** `NODE_NUMBERS` a node, in `PoseParts.nodes`' order */
  nodes: Float64Array;
  /** the attributes written since the last pose: their place in `PoseParts.attributes` and their numbers */
  written: { at: number; array: ArrayBufferView }[];
}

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

/** The parts of the model under `root` a pose is read from or laid onto. */
export function poseParts(root: Node): PoseParts {
  const nodes: Node[] = [];
  root.traverse((node) => nodes.push(node));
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

/** The pose of `parts` as numbers now, with the attributes written since it was last read. */
export function packPose(parts: PoseParts): PackedPose {
  const numbers = new Float64Array(parts.nodes.length * NODE_NUMBERS);
  let at = 0;
  for (const node of parts.nodes) {
    const { position: p, quaternion: q, scale: s } = node;
    numbers[at++] = p.x; numbers[at++] = p.y; numbers[at++] = p.z;
    numbers[at++] = q.x; numbers[at++] = q.y; numbers[at++] = q.z; numbers[at++] = q.w;
    numbers[at++] = s.x; numbers[at++] = s.y; numbers[at++] = s.z;
    numbers[at++] = node.visible ? 1 : 0;
  }
  const written: PackedPose['written'] = [];
  parts.attributes.forEach((attribute, index) => {
    if (attribute.version === parts.versions[index]) return;
    parts.versions[index] = attribute.version;
    written.push({ at: index, array: attribute.array.slice() });
  });
  return { nodes: numbers, written };
}

/** The buffers a packed pose can hand over whole (`postMessage`'s transfer). */
export function poseBuffers(pose: PackedPose): ArrayBuffer[] {
  return [pose.nodes.buffer as ArrayBuffer, ...pose.written.map((each) => each.array.buffer as ArrayBuffer)];
}

/** Whether a pose was read from a model of the same parts as `parts` (built alike, the same gear). */
export const poseFits = (parts: PoseParts, pose: PackedPose): boolean =>
  pose.nodes.length === parts.nodes.length * NODE_NUMBERS
  && pose.written.every((each) => parts.attributes[each.at]?.array.length === (each.array as Float32Array).length);

/** Lays `pose` onto `parts`: each node's numbers that differ written (so only what moved is the engine's to write
 *  again), and each attribute written whole. */
export function layPose(parts: PoseParts, pose: PackedPose): void {
  const numbers = pose.nodes;
  let at = 0;
  for (const node of parts.nodes) {
    const { position: p, quaternion: q, scale: s } = node;
    if (p.x !== numbers[at] || p.y !== numbers[at + 1] || p.z !== numbers[at + 2]) {
      p.set(numbers[at], numbers[at + 1], numbers[at + 2]);
    }
    at += 3;
    if (q.x !== numbers[at] || q.y !== numbers[at + 1] || q.z !== numbers[at + 2] || q.w !== numbers[at + 3]) {
      q.set(numbers[at], numbers[at + 1], numbers[at + 2], numbers[at + 3]);
    }
    at += 4;
    if (s.x !== numbers[at] || s.y !== numbers[at + 1] || s.z !== numbers[at + 2]) {
      s.set(numbers[at], numbers[at + 1], numbers[at + 2]);
    }
    at += 3;
    const shown = numbers[at++] === 1;
    if (node.visible !== shown) node.visible = shown;
  }
  for (const each of pose.written) {
    const attribute = parts.attributes[each.at];
    (attribute.array as Float32Array).set(each.array as Float32Array);
    attribute.needsUpdate = true;
    parts.versions[each.at] = attribute.version;
  }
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
