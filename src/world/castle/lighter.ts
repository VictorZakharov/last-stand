// The folk's hands (and necks) on fewer triangles: a hand is sculpted for a hero's, seen close through his own eyes, 12,500
// triangles of it, and twenty folk's were half of all the castle drew. Each hand's shape is thinned once, its vertices
// kept as they are, and shared by every hand of that side.
import {
  AttachedBindMode, Attribute, Geometry, Mesh, mergeVertices, SkinnedMesh, type Node,
} from '../../engine/api/index.ts';
import { simplifiedIndex, type Simplifier } from '../../entities/models/simplifyIndex';

/** the share of a hand's triangles kept, and how far off its surface they may lie (m) */
const DETAIL = { share: 0.22, error: 0.0012, sloppy: 0.004 };
/** a shape under this many triangles is left whole */
const WORTH = 400;

let simplifier: Simplifier | null = null;
/** The simplifier, fetched once: waited for before `lighten`. */
export async function readyLighter(): Promise<void> {
  if (simplifier) return;
  const { MeshoptSimplifier } = await import('meshoptimizer/simplifier');
  await MeshoptSimplifier.ready;
  simplifier = MeshoptSimplifier;
}

const thinned = new WeakMap<Geometry, Geometry>();

/** `geometry` on fewer triangles, or itself where few enough would be saved. */
function thin(asMade: Geometry): Geometry {
  const made = thinned.get(asMade);
  if (made) return made;
  // (a neck comes with every face's corners its own, and no simplifier can tell what joins what)
  const geometry = asMade.index ? asMade : mergeVertices(asMade);
  const { index, attributes } = geometry;
  let light = geometry;
  if (simplifier && index && index.count / 3 >= WORTH) {
    const fewer = simplifiedIndex(simplifier, new Uint32Array(index.array), new Float32Array(attributes.position.array), DETAIL);
    if (fewer) {
      light = new Geometry();
      for (const [name, attribute] of Object.entries(attributes)) light.setAttribute(name, attribute);
      light.setIndex(new Attribute(fewer, 1));
      light.userData.shared = true;
    }
  }
  thinned.set(asMade, light);
  return light;
}

/** Every mesh under `hand` drawn on fewer triangles. */
export function lighten(hand: Node): void {
  hand.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry = thin(mesh.geometry);
    if (mesh instanceof SkinnedMesh && mesh.bindMode === AttachedBindMode) {
      // The engine otherwise submits every finger, nail and neck behind
      // the camera. Keep each on its own node so swapping a glove still
      // hides its bare skin. Only casters need the long shadow allowance.
      mesh.userData.drawnOn = mesh;
      mesh.userData.reach = 0.5 + (mesh.castShadow ? 8 : 0);
    }
  });
}
