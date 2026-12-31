// Clusters hold absolute transforms. A walk through either gate moves a whole place relative to the road,
// including its stationary trees and rocks. Their ordinary meshes follow the parent automatically.
import { Mat4, type InstancedMesh } from './api/index.ts';
import type { Engine } from './pkg/bulwark';

const ROW_FLOATS = 32;
const local = new Mat4(), model = new Mat4();

function write(row: Float32Array, at: number, matrix: Mat4, tint?: ArrayLike<number>, i = 0): void {
  row.set(matrix.elements, at);
  row[at + 16] = tint?.[i * 3] ?? 1;
  row[at + 17] = tint?.[i * 3 + 1] ?? 1;
  row[at + 18] = tint?.[i * 3 + 2] ?? 1;
  row[at + 19] = row[at + 22] = 1;
  row[at + 20] = -1;
}

/** A warm-up instance where no camera or sun sees it. */
export const OUT_OF_SIGHT = new Float32Array(ROW_FLOATS);
write(OUT_OF_SIGHT, 0, new Mat4().makeTranslation(0, -1e5, 0));

/** Remember the parent placement of a batch whose individual instances are static. */
export class ClusterRows {
  private world = new Mat4();
  private count = -1;

  /** A shader warm-up replaced these rows with a dummy out of sight. */
  invalidate(): void { this.count = -1; }

  /** Refresh once before the next visible cut when a whole place has moved. */
  sync(engine: Pick<Engine, 'set_pulled_rows'>, id: number, mesh: InstancedMesh): void {
    const world = mesh.matrixWorld;
    if (this.count === mesh.count && this.world.equals(world)) return;
    const rows = new Float32Array(mesh.count * ROW_FLOATS);
    const matrices = mesh.instanceMatrix.array, tint = mesh.instanceColor?.array;
    for (let i = 0; i < mesh.count; i++) {
      model.multiplyMatrices(world, local.fromArray(matrices, i * 16));
      write(rows, i * ROW_FLOATS, model, tint, i);
    }
    engine.set_pulled_rows(id, rows);
    this.world.copy(world);
    this.count = mesh.count;
  }
}
