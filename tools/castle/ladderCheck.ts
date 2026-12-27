// `npm run castle -- fewer`: the place's frames with what's far off drawn from fewer triangles
// (src/world/roomLadder.ts),
// held to the same frames drawn from every one.
import { HERO_LADDER, TOP_RUNG } from '../../src/entities/models/heroLadder';
import { G } from '../../src/state';
import { ROOM_LADDER } from '../../src/world/roomLadder';
import { Frustum, Mat4, Sphere, type InstancedMesh, type Mesh, type Node } from '../../src/engine/api/index.ts';
import { framesApart, settledFrame, type Culled, type Eye } from './cullCheck';

/** how far apart a pixel's channels may be together (of 765), and the most of a frame's pixels that may be further: an
 *  edge moved by under a pixel changes its own pixels alone */
const APART = 90;
const SHARE = 0.01;

/** `near`: the view the canary is seen from. Each view's saving in a line, both frames of each pictured, and those
 * where more differs than an edge's pixels. */
export async function ladderCheck(group: Node, near: string, names: string[], { look, viewOf,
  pictured }: Eye): Promise<Culled> {
  const result: Culled = { measured: [], faults: [], pictures: {} };
  const at = async (name: string, on: number) => {
    ROOM_LADDER.on = on;
    return settledFrame(look, viewOf(name));
  };
  for (const name of names) {
    const fewer = await at(name, 1);
    const drawn = trianglesOf(group, viewNow());
    const whole = await at(name, 0);
    const share = framesApart(whole.image.data, fewer.image.data, APART) / (whole.image.width * whole.image.height);
    const said = `${fewer.triangles} of ${whole.triangles} triangles, ${(100 * share).toFixed(2)}% of its pixels apart`;
    result.measured.push(`${name}: ${said}`);
    const kinds = [...drawn].sort((one, other) => other[1] - one[1]).slice(0, IN_VIEW);
    result.measured.push(...kinds.map(([kind, count]) => `    ${Math.round(count)} in its view: ${kind}`));
    if (share > SHARE) result.faults.push(`${name}: ${(100 * share).toFixed(2)}% of its pixels apart`);
    result.pictures[`fewer-${name}`] = pictured(fewer.image);
    result.pictures[`fewer-${name}-whole`] = pictured(whole.image);
  }
  // (the canary: a face from before him on the coarsest rung must be seen)
  HERO_LADDER.force = TOP_RUNG;
  const coarse = await at(near, 1);
  const least = trianglesOf(group);
  HERO_LADDER.force = -1;
  const whole = await at(near, 0);
  const all = trianglesOf(group);
  const pixels = whole.image.width * whole.image.height;
  const caught = framesApart(whole.image.data, coarse.image.data, APART) / pixels;
  if (caught <= SHARE) result.faults.push('BLIND: its canary passed');
  result.measured.push(`${near} on its coarsest: ${(100 * caught).toFixed(2)}% apart`);
  ROOM_LADDER.on = 1;
  // (what stays heavy however far off it is)
  const heaviest = [...least].sort((one, other) => other[1] - one[1]).slice(0, HEAVIEST);
  for (const [name, count] of heaviest) {
    result.measured.push(`  ${Math.round(count)} of ${Math.round(all.get(name) ?? 0)} at the coarsest: ${name}`);
  }
  return result;
}

/** how many kinds of mesh the check names */
const HEAVIEST = 20;
/** and of each view */
const IN_VIEW = 25;

/** What the camera has in its view. */
function viewNow(): Frustum {
  const { matrixWorld, projectionMatrix } = G.camera;
  return new Frustum().setFromProjectionMatrix(new Mat4().copy(matrixWorld).invert().premultiply(projectionMatrix));
}

/** Whether `mesh` reaches into `view` (a body's and a set of copies' are taken to). */
function inView(mesh: Mesh, view: Frustum): boolean {
  if (!mesh.frustumCulled || (mesh as InstancedMesh).isInstancedMesh) return true;
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  return view.intersectsSphere(new Sphere().copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld));
}

/** The triangles each kind of mesh shown under `group` is drawn from, by its name and its parent's: those in `view`
 *  alone, where one is given. */
function trianglesOf(group: Node, view: Frustum | null = null): Map<string, number> {
  const counts = new Map<string, number>();
  group.traverseVisible((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.layers.isEnabled(0) || (view && !inView(mesh, view))) return;
    const { index, attributes } = mesh.geometry;
    const copies = (mesh as InstancedMesh).isInstancedMesh ? (mesh as InstancedMesh).count : 1;
    const name = `${mesh.name || 'unnamed'}, in ${mesh.parent?.name || 'unnamed'} (${copies > 1
      ? `${copies} of it` : 'one'})`
      .replaceAll(/\bmerged \d+\b/g, 'merged');
    counts.set(name, (counts.get(name) ?? 0) + (copies * (index ?? attributes.position).count) / 3);
  });
  return counts;
}
