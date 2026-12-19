// The castle's stones made beside the page (world/castleStones.ts asks): the stone's maps (world/castleMaps.ts), and a
// kind's mesh (world/castlePieces.ts), its finest level kept to what its surface needs, then its levels of clusters
// (engine/clusterLevels.ts), each a few hundred milliseconds of work a weak laptop's page would otherwise stall on,
// two dozen of them as the castle's room is built.
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { stoneMesh, type StoneKind, type StoneMesh } from './castlePieces';
import { clusterLevels } from '../engine/clusterLevels';
import { stoneMaps } from './castleMaps';

/** the finest level's error (m): every triangle kept is one the surface needs to stay within it, a tenth of a
 *  millimetre (a twelfth of a pixel at 1.2 m in 1080 lines): what a stone was made with past that was more rows
 *  than its surface has detail for */
const FINEST = 0.0001;

/** `mesh` simplified to `FINEST`, its corners those its triangles keep (its normals the dense mesh's, so the light
 *  falls as on what it was made from). */
function finest(mesh: StoneMesh): StoneMesh {
  const [kept] = MeshoptSimplifier.simplify(mesh.index, mesh.positions, 3, 0, FINEST, ['ErrorAbsolute']);
  const remap = new Int32Array(mesh.positions.length / 3).fill(-1);
  let count = 0;
  for (const corner of kept) if (remap[corner] < 0) remap[corner] = count++;
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3);
  remap.forEach((to, from) => {
    if (to < 0) return;
    positions.set(mesh.positions.subarray(from * 3, from * 3 + 3), to * 3);
    normals.set(mesh.normals.subarray(from * 3, from * 3 + 3), to * 3);
  });
  return { positions, normals, index: Uint32Array.from(kept, (corner) => remap[corner]) };
}

self.onmessage = async (event: MessageEvent<{ ask: number; kind?: StoneKind; maps?: boolean }>) => {
  const { ask, kind, maps } = event.data;
  try {
    if (maps) {
      const { colour, relief } = stoneMaps();
      (self as unknown as Worker).postMessage({ ask, colour, relief }, [colour.buffer, relief.buffer]);
      return;
    }
    await MeshoptSimplifier.ready;
    const made = stoneMesh(kind!);
    const mesh = finest(made);
    const levels = await clusterLevels(mesh.positions, mesh.index, mesh.normals);
    const sent = [mesh.positions.buffer, mesh.normals.buffer, mesh.index.buffer, levels.indices.buffer,
      levels.runs.buffer, levels.tests.buffer];
    (self as unknown as Worker).postMessage({ ask, mesh, made: levels, dense: made.index.length / 3 }, sent);
  } catch (error) {
    (self as unknown as Worker).postMessage({ ask, error: error instanceof Error ? error.message : String(error) });
  }
};
