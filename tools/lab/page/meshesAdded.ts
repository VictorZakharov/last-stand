// What the engine was handed as new meshes over a measure, summed by name (`MESHES_ADDED` in
// `src/engine/slowMeshes.ts`): how many in all and their bytes, and the names that took the most bytes. `perf
// --detail-worker` says it of the wait for its partners' first frames, which was 7 s of uploads with 63 of them.

/** A name's sum of the meshes handed over. */
export interface MeshesSum {
  readonly count: number;
  readonly vertices: number;
  readonly bytes: number;
}

/** how many names the line lists */
const NAMED = 12;

/** `bytes` in megabytes, one place. */
function megabytes(bytes: number): string {
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

/** A line of `sums`: the meshes and bytes in all, then the names that took most bytes; empty where none. */
export function meshesAddedLine(sums: ReadonlyMap<string, MeshesSum>): string {
  let count = 0;
  let bytes = 0;
  for (const sum of sums.values()) {
    count += sum.count;
    bytes += sum.bytes;
  }
  if (!count) return '';
  const largest = [...sums.entries()].sort((a, b) => b[1].bytes - a[1].bytes).slice(0, NAMED);
  const named = largest.map(([name, sum]) => `${name || 'unnamed'} ${sum.count} (${megabytes(sum.bytes)})`);
  return `the engine took ${count} meshes, ${megabytes(bytes)}; most: ${named.join(', ')}`;
}
