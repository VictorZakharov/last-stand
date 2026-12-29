// A typed-array upload and optional detail levels over the same vertices. No device or page objects in a job.
import type { pack_mesh } from '../bulwark';

type Indices = Uint8Array | Uint16Array | Uint32Array;
interface Attribute {
  array: ArrayLike<number>;
  version: number;
  count: number;
  itemSize: number;
}
export interface Source {
  attributes: Record<string, Attribute | undefined>;
  index: Attribute | null;
}
export interface MeshInput {
  position: Float32Array;
  normal?: Float32Array;
  uv?: Float32Array;
  colour?: Float32Array;
  channels: number;
  triangles?: Indices;
  skinIndex?: Uint16Array | Float32Array;
  skinWeight?: Float32Array;
  steps?: readonly number[];
}
export interface Loaded { packet: Uint8Array; levels?: (Uint32Array | null)[] }

const floats = new Float32Array(0), shorts = new Uint16Array(0), empty = new Uint32Array(0);

export function loadMesh(pack: typeof pack_mesh, source: MeshInput): Loaded {
  const { position, normal, uv, colour, channels, triangles, skinIndex, skinWeight, steps } = source;
  const index = !triangles ? empty : triangles instanceof Uint32Array ? triangles : Uint32Array.from(triangles);
  const joints = skinIndex instanceof Float32Array ? Uint16Array.from(skinIndex) : skinIndex;
  const packet = pack(position, normal ?? floats, uv ?? floats, colour ?? floats, channels,
    index, joints ?? shorts, skinWeight ?? floats);
  return { packet, levels: steps && ribbonLevels(index, steps) };
}

// Recognise two triangles per strip segment. Scan the topology once for every requested
// level. Preserve unrelated triangles, UV seams, winding and each run's final row.
export function ribbonLevels(index: ArrayLike<number>, steps: readonly number[]): (Uint32Array | null)[] {
  const n = index.length;
  if (n % 3 || !n) return steps.map(() => null);
  const limit = Math.floor(n * 0.8);
  const levels = steps.map(() => new Uint32Array(limit));
  const sizes = new Uint32Array(steps.length);
  const row = (i: number, a: number) => i + 6 <= n && index[i] === a && index[i + 1] === a + 1 &&
    index[i + 2] === a + 3 && index[i + 3] === a && index[i + 4] === a + 3 && index[i + 5] === a + 2;
  for (let i = 0; i < n;) {
    const start = index[i];
    let segments = 0;
    while (row(i + segments * 6, start + segments * 2)) segments++;
    for (let level = 0; level < steps.length; level++) {
      let at = sizes[level];
      if (at > limit) continue;
      const out = levels[level];
      if (!segments) {
        out[at++] = start; out[at++] = index[i + 1]; out[at++] = index[i + 2];
      } else {
        const step = Math.max(1, steps[level] | 0);
        for (let j = 0; j < segments; j += step) {
          const a = start + 2 * j, b = start + 2 * Math.min(segments, j + step);
          out[at++] = a; out[at++] = a + 1; out[at++] = b + 1;
          out[at++] = a; out[at++] = b + 1; out[at++] = b;
        }
      }
      sizes[level] = at;
    }
    i += segments ? 6 * segments : 3;
  }
  return levels.map((out, level) => sizes[level] <= limit ? out.slice(0, sizes[level]) : null);
}

const ribbons = new WeakMap<ArrayLike<number>, {
  count: number; version: number; levels: Map<number, Uint32Array | null>;
}>();

function remember(index: Attribute, steps: readonly number[], levels: (Uint32Array | null)[]) {
  const entry = { count: index.count, version: index.version, levels: new Map(steps.map((s, i) => [s, levels[i]])) };
  ribbons.set(index.array, entry);
  return entry;
}

/** Immediate callers use exactly the worker's simplification. Cache negative answers too. */
export function ribbonLevel(index: Attribute, steps: readonly number[], step: number): Uint32Array | null {
  let hit = ribbons.get(index.array);
  if (!hit || hit.version !== index.version || hit.count !== index.count || !hit.levels.has(step)) {
    const values = index.count === index.array.length ? index.array
      : Array.prototype.slice.call(index.array, 0, index.count);
    hit = remember(index, steps, ribbonLevels(values, steps));
  }
  return hit.levels.get(step) ?? null;
}

/** Detached input descriptions. Unusual attribute layouts keep the caller's normal conversion path. */
export function meshInput(source: Source, steps?: readonly number[]): MeshInput | undefined {
  const { position, normal, uv, color, skinIndex, skinWeight } = source.attributes;
  const index = source.index;
  if (!position || !(position.array instanceof Float32Array) || position.itemSize !== 3 ||
      (normal && !(normal.array instanceof Float32Array)) || (uv && !(uv.array instanceof Float32Array)) ||
      (color && !(color.array instanceof Float32Array)) ||
      (skinIndex && !(skinIndex.array instanceof Uint16Array || skinIndex.array instanceof Float32Array)) ||
      (skinWeight && !(skinWeight.array instanceof Float32Array)) ||
      (index && !(index.array instanceof Uint32Array || index.array instanceof Uint16Array ||
        index.array instanceof Uint8Array))) return;
  for (const a of [position, normal, uv, color, skinIndex, skinWeight, index]) {
    if (a && a.count * a.itemSize !== a.array.length) return;
  }
  return {
    position: position.array, normal: normal?.array as Float32Array | undefined, uv: uv?.array as Float32Array | undefined,
    colour: color?.array as Float32Array | undefined, channels: color?.itemSize ?? 0,
    skinIndex: skinIndex?.array as Uint16Array | Float32Array | undefined,
    skinWeight: skinWeight?.array as Float32Array | undefined,
    triangles: index?.array as Indices | undefined, steps: index ? steps : undefined,
  };
}

function versions({ attributes: a, index }: Source) {
  return [a.position, a.normal, a.uv, a.color, a.skinIndex, a.skinWeight, index].map(each => each?.version ?? 0);
}

// Assembly returns brand new streams with version zero. Existing meshes carry their
// own revisions. Neither a late answer nor a changed source can install a stale buffer.
const ready = new WeakMap<Float32Array, { input: MeshInput; revisions: number[]; loaded: Loaded }>();
export function expectMesh(source: Source, input: MeshInput) {
  const revisions = versions(source);
  return (loaded: Loaded) => {
    ready.set(input.position, { input, revisions, loaded });
    return () => { if (ready.get(input.position)?.loaded === loaded) ready.delete(input.position); };
  };
}

export function assembledMesh(input: MeshInput, loaded: Loaded) {
  ready.set(input.position, { input, revisions: [0, 0, 0, 0, 0, 0, 0], loaded });
}

const transferable = new WeakSet<Uint8Array>();

/** Claim only owned worker output. All ordinary device arguments still use snapshots. */
export function claimUpload(packet: Uint8Array): boolean {
  return transferable.delete(packet);
}

/** Consume at most once, at the original upload in resource order. */
export function takeMesh(source: Source): Uint8Array | undefined {
  const key = source.attributes.position?.array;
  if (!(key instanceof Float32Array)) return;
  const hit = ready.get(key);
  if (!hit) return;
  const { input, revisions, loaded } = hit;
  const now = meshInput(source);
  ready.delete(key);
  if (!now || input.triangles !== now.triangles || input.normal !== now.normal || input.uv !== now.uv ||
      input.colour !== now.colour || input.channels !== now.channels || input.skinIndex !== now.skinIndex ||
      input.skinWeight !== now.skinWeight || versions(source).some((v, i) => v !== revisions[i])) return;
  if (source.index && input.steps && loaded.levels) remember(source.index, input.steps, loaded.levels);
  transferable.add(loaded.packet);
  return loaded.packet;
}
