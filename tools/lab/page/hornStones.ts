// tools/lab hornfilm: the old wall's fallen stones at rest (world/memory/village.ts), none in the air: each one's
// lowest corner is in the grass, or on another stone under it. By eye a dark patch near one can't be told from the
// shadow of a stone that hangs.
import { G } from '../../../src/state';
import { Box3, Vec3, type Mesh } from './sceneApi.ts';

/** how far over the grass a stone's lowest corner may be, or over the top of the one it lies on (m) */
const OFF = 0.05;

interface Stone { mesh: Mesh; box: Box3; foot: Vec3 }

/** A stone as it lies: its bounds and its lowest corner. */
function lying(mesh: Mesh): Stone {
  mesh.updateWorldMatrix(true, false);
  const corners = mesh.geometry.getAttribute('position');
  const box = new Box3(), foot = new Vec3(0, Infinity, 0), at = new Vec3();
  for (let i = 0; i < corners.count; i++) {
    at.fromBufferAttribute(corners, i).applyMatrix4(mesh.matrixWorld);
    box.expandByPoint(at);
    if (at.y < foot.y) foot.copy(at);
  }
  return { mesh, box, foot };
}

/** The stones in the air, each by where it is, and how many there are in all. `lifted`: one raised first (a canary). */
export function stonesInAir(lifted: boolean): { stones: number; faults: string[] } {
  const meshes: Mesh[] = [];
  G.scene.traverse((node) => { if (node.name === 'fallen stone') meshes.push(node as Mesh); });
  if (lifted && meshes.length) meshes[0].position.y += 2;
  const stones = meshes.map(lying);
  if (lifted && meshes.length) meshes[0].position.y -= 2;
  const faults = stones.flatMap((stone) => {
    const { x, y, z } = stone.foot;
    if (y < OFF) return [];
    const under = stones.some((other) => other !== stone && other.box.max.y > y - OFF && other.box.min.y < y
      && x > other.box.min.x && x < other.box.max.x && z > other.box.min.z && z < other.box.max.z);
    return under ? [] : [`a fallen stone hangs ${(y * 100).toFixed(0)} cm up at ${x.toFixed(1)}, ${z.toFixed(1)}`];
  });
  return { stones: stones.length, faults };
}
