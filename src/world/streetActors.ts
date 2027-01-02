// The engine visits hundreds of individual meshes even for one fully offscreen
// villager. Reject a whole rig only when its props AND shadow miss this camera.
import { Box3, type Camera, Frustum, Mat4, type Node, Vec3, WebGPUCoordinateSystem } from '../engine/api/index.ts';
import { type ShadowFall, withShadow } from './shadowFall';

const actors = new Map<string, Node>();
const projection = new Mat4(), view = new Frustum(), p = new Vec3(), bounds = new Box3(), shade = new Box3();
const out = new WeakSet<Node>();

export function streetActor(id: string, root: Node): void { actors.set(id, root); }
export function offStreetView(root: Node): boolean { return out.has(root); }

export function hideStreetActors(camera: Camera, fall: ShadowFall | null, hide: (node: Node) => void): void {
  projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  view.setFromProjectionMatrix(projection, WebGPUCoordinateSystem, camera.reversedDepth);
  for (const actor of actors.values()) {
    out.delete(actor);
    if (!actor.visible || !actor.parent) continue;
    actor.getWorldPosition(p);
    // Allow for a carried tool, a raised arm or a sleeping body on either side.
    bounds.min.set(p.x - 2, p.y - 1.4, p.z - 2);
    bounds.max.set(p.x + 2, p.y + 2.7, p.z + 2);
    if (!view.intersectsBox(withShadow(bounds, fall, shade))) {
      hide(actor);
      out.add(actor);
    }
  }
}
