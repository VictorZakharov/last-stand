// What grows round the castle left out of a frame where the ring's walls hide it from an eye inside them: from the yard all of
// it but what the gate shows, and from the walls' walk and the keep's roof what lies in the far walls' lee. A patch is asked
// about whole, so what's to be left out is planted in patches round the ring (`pastWalls`), or its copies are asked about a
// clump at a time (`strewnPastWalls`). Held to the frame drawn whole by `npm run castle -- culls`, and the sum to rays of its
// own by `castle:test`.
import { beyondRing } from '../../data/castlePlan';
import { Box3, Frustum, Mat4, Vec3, type Camera, type InstancedMesh, type Node } from '../../engine/api/index.ts';
import { TAU } from '../../util';
import { isDrawingStill } from '../culling';
import { registerCull } from '../culls';
import { boxThroughDoor, conesFrom, dropCones } from '../doorCones';
import { addFrameCull } from '../doorways';
import { boxOfCopies } from '../roomLadder';
import { leftOut } from './leftOut';
import { LAND } from './pass/lie';
import { FROM_WARD, TOP } from './wardSight';

/** how much lower than the walls' tops they're taken to hide (m) */
const SPARE = 0.15;
/** what's strewn all round is asked about in clumps: so many ways round, and one behind the other this far apart (m) */
const CLUMPS = { round: 24, deep: 25 };

let off = false;
registerCull("what grows past the ward's walls", (held) => { off = held; });

const _eye = new Vec3(), _copy = new Mat4(), _one = new Box3();
const _toScreen = new Mat4(), _view = new Frustum();

/** `mesh`, a patch of what grows outside the walls and casts nothing, left out while they hide it. */
export function pastWalls(mesh: InstancedMesh): void {
  mesh.userData.pastWalls = [boxOfCopies(mesh)];
}

/** `meshes`, one planting strewn all round outside the walls that casts nothing, left out while they hide every clump of it. */
export function strewnPastWalls(meshes: readonly InstancedMesh[]): void {
  const clumps = new Map<number, Box3>();
  for (const mesh of meshes) {
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    for (let k = 0; k < mesh.count; k++) {
      mesh.getMatrixAt(k, _copy);
      _one.copy(mesh.geometry.boundingBox!).applyMatrix4(_copy.premultiply(mesh.matrixWorld));
      const [x, z] = [_copy.elements[12] - LAND.x, _copy.elements[14] - LAND.z];
      const way = Math.floor((Math.atan2(x, z) / TAU + 0.5) * CLUMPS.round);
      const clump = way + (CLUMPS.round + 1) * Math.floor(Math.hypot(x, z) / CLUMPS.deep);
      const box = clumps.get(clump);
      if (box) box.union(_one);
      else clumps.set(clump, _one.clone());
    }
  }
  const boxes = [...clumps.values()];
  for (const mesh of meshes) mesh.userData.pastWalls = boxes;
}

/** Whether the walls hide all that's in `box`, outside them, from an eye inside them, or out past one and over it: what's under
 *  the line from the eye over their tops, which falls behind them from an eye above those and climbs from one below. */
export function wallsHide(box: Box3, eye: Vec3): boolean {
  const { least, most } = beyondRing(eye, box);
  if (most === Infinity) return false;
  const over = eye.y - (TOP - SPARE);
  return box.max.y < eye.y - over * (over > 0 ? most : Math.max(1, least));
}

/** From now on the frames drawn from the ward and its walls leave out the patches under `ward` they hide, while it's shown and they
 *  stand whole (`whole`). */
export function cullPastWalls(ward: Node, whole: () => boolean): void {
  const put: Node[] = [];
  const showHidden = (): void => {
    for (const node of put) node.visible = true;
    put.length = 0;
  };
  // (a planting all round is one to the engine, which asks about each of its copies: with none in view it's not handed over)
  const isHidden = (box: Box3): boolean => !_view.intersectsBox(box) || (wallsHide(box, _eye) && !boxThroughDoor(box));
  let woods: Node | undefined;
  addFrameCull((camera: Camera) => {
    if (!ward.visible || !ward.parent || ward.position.z !== 0 || off || !whole() || isDrawingStill()) return showHidden;
    woods ??= ward.getObjectByName('near woods');
    camera.getWorldPosition(_eye);
    if (!woods) return showHidden;
    _view.setFromProjectionMatrix(_toScreen.copy(camera.matrixWorld).invert().premultiply(camera.projectionMatrix));
    conesFrom(FROM_WARD, _eye, false);
    let asked: Box3[] | undefined, hidden = false;
    for (const patch of woods.children) {
      const boxes = patch.userData.pastWalls as Box3[] | undefined;
      if (!boxes || !patch.visible) continue;
      // (a planting's meshes stand one after another, and share their boxes)
      if (boxes !== asked) [asked, hidden] = [boxes, boxes.every(isHidden)];
      if (!hidden) continue;
      patch.visible = false;
      put.push(patch);
      leftOut.push(patch.name);
    }
    dropCones();
    return showHidden;
  });
}
