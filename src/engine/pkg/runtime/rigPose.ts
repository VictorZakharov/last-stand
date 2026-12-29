// The worker and the stage need only the same ordered nodes and writable streams.
// Keep doubles through the handoff so the next local pose starts on the same transforms.
interface Point { x: number; y: number; z: number; set(x: number, y: number, z: number): unknown }
interface Joint {
  position: Point;
  scale: Point;
  quaternion: { x: number; y: number; z: number; w: number; set(x: number, y: number, z: number, w: number): unknown };
  visible: boolean;
}
type Values = Float32Array | Float64Array | Int8Array | Uint8Array | Uint8ClampedArray
  | Int16Array | Uint16Array | Int32Array | Uint32Array;
interface Stream { array: Values; version: number; set needsUpdate(value: boolean) }
export interface PoseParts<N extends Joint = Joint, A extends Stream = Stream> {
  nodes: N[];
  attributes: A[];
  versions: number[];
}

export const NODE_NUMBERS = 11;

/** A rig's pose as plain numbers (structured-cloneable, its arrays transferable). */
export interface PackedPose {
  /** `NODE_NUMBERS` a node, in `PoseParts.nodes`' order */
  nodes: Float64Array;
  /** the attributes written since the last pose: their place in `PoseParts.attributes` and their numbers */
  written: { at: number; array: Values }[];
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
  && pose.written.every((each) => parts.attributes[each.at]?.array.length === each.array.length
    && parts.attributes[each.at].array.constructor === each.array.constructor);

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
    attribute.array.set(each.array);
    attribute.needsUpdate = true;
    parts.versions[each.at] = attribute.version;
  }
}
