// What solid thing stands between two points of the scene as it's shown now: a ray against what's drawn alone. Hidden
// subtrees are never entered, as the village's other rooms and battlegrounds stay in the scene unshown: a ray through
// all of it took the climb of `lab attic` over three minutes.
import { G } from '../../../src/state';
import { Mesh, Raycaster, type Material, type Node, type Vec3 } from './sceneApi.ts';

/** Every solid mesh drawn now, but for `skip`'s own. */
function solids(skip: Node | null): Mesh[] {
  const found: Mesh[] = [];
  const walk = (node: Node): void => {
    if (!node.visible || node === skip) return;
    if (node instanceof Mesh && !(node.material as Material).transparent) found.push(node);
    for (const child of node.children) walk(child);
  };
  walk(G.scene);
  return found;
}

/** The name of the nearest solid thing on the way from `from` to `to`, from `near` m off to `short` m before it. */
export function inTheWay(from: Vec3, to: Vec3, near: number, short: number, skip: Node | null = null): string | null {
  const way = to.clone().sub(from), far = way.length();
  // (a camera whose place is no number sees nothing, and a ray from it meets nothing: said, or it reads as clear)
  if (!Number.isFinite(far)) return 'nothing at all: the camera or what it looks for is lost (not a number)';
  const ray = new Raycaster(from, way.normalize(), near, Math.max(near, far - short));
  ray.layers.enableAll();
  const hit = ray.intersectObjects(solids(skip), false)[0];
  if (!hit) return null;
  for (let at: Node | null = hit.object; at; at = at.parent) if (at.name) return at.name;
  return 'something unnamed';
}
