// `lab insights`'s read of the study corner's lectern (#964, world/scrollShelf.ts): its parts, as the room stands
// built, clear of the west and front walls and of the scroll cabinet,
// standing square, and its book turned to the room's
// middle. From Kenneth's play: "position of the stand in the corner needs to be fixed", the lectern jammed into the
// corner by the cabinet, its book to the wall, its candle's ledge against the cabinet's side.
import { Box3, Mat4, Vec3, boundsOf, type Mesh, type Node } from './sceneApi.ts';
import { HOUSES } from '../../../src/data/houses';
import { builtRoom } from './roomFrame';

/** how far its parts stand off each wall's face and off the cabinet at least (m), how near upright it stands (its up's
 *  dot with the room's), and how near its book faces the room's middle (the dot of their ways along the floor) */
const CLEAR = { wall: 0.4, cabinet: 0.25, square: 0.999, facing: 0.8 };

/** where it stood before Kenneth's note, in the east wall's frame (along it, out from it, turned): the canary's
 *  place */
const IN_THE_CORNER = { along: 3.86, out: 0.45, turn: 0.55 };

/** The boxes `node`'s parts stand in (world): its meshes' own, and those the room's merge kept of the parts it took
 *  (`mergedParts`, dev builds: merged into the room, its meshes are gone from under it). */
function partBoxes(node: Node): Box3[] {
  const boxes: Box3[] = [];
  node.traverse((part) => {
    const kept = part.userData.mergedParts as Box3[] | undefined;
    if (kept) boxes.push(...kept.map((box) => box.clone()));
    if ((part as Mesh).isMesh) boxes.push(boundsOf(part));
  });
  return boxes;
}

/** One box round all of `boxes`, each moved by `matrix` first. */
function unionOf(boxes: Box3[], matrix: Mat4): Box3 {
  const whole = new Box3();
  for (const box of boxes) whole.union(box.clone().applyMatrix4(matrix));
  return whole;
}

/** How far apart two boxes stand along the floor (m: 0 where they meet or cut into each other). */
function floorGap(a: Box3, b: Box3): number {
  const dx = Math.max(0, a.min.x - b.max.x, b.min.x - a.max.x);
  const dz = Math.max(0, a.min.z - b.max.z, b.min.z - a.max.z);
  return Math.hypot(dx, dz);
}

/** The move from where the lectern stands to its old place in the corner (world): the canary's. */
function toTheCorner(lectern: Node): Mat4 {
  const old = new Mat4().makeRotationY(IN_THE_CORNER.turn).setPosition(IN_THE_CORNER.along, 0, IN_THE_CORNER.out);
  old.premultiply(lectern.parent!.matrixWorld);
  return old.multiply(lectern.matrixWorld.clone().invert());
}

/** The lectern by the scroll shelf off the walls and the cabinet, square to the floor, its book to the room's middle.
 *  The canary reads it as it stood before, in the corner. */
export function lecternStands(lines: string[], problems: string[], canary: boolean): void {
  const room = builtRoom('library').group;
  room.updateWorldMatrix(true, true);
  const lectern = room.getObjectByName('bestiary lectern');
  const top = room.getObjectByName('bestiary lectern top');
  const cabinet = room.getObjectByName('scroll cabinet');
  if (!lectern || !top || !cabinet) {
    problems.push('no lectern or scroll cabinet in the library');
    return;
  }
  const moved = canary ? toTheCorner(lectern) : new Mat4();
  const toRoom = room.matrixWorld.clone().invert();
  const lecternParts = partBoxes(lectern), cabinetParts = partBoxes(cabinet);
  if (!lecternParts.length || !cabinetParts.length) {
    problems.push(`the lectern's parts (${lecternParts.length}) or the cabinet's (${cabinetParts.length}) not found`);
    return;
  }
  const stands = unionOf(lecternParts, new Mat4().multiplyMatrices(toRoom, moved));
  const shelf = unionOf(cabinetParts, toRoom);
  const [halfX, halfZ] = HOUSES.library.half;
  const offSide = halfX - stands.max.x, offFront = halfZ - stands.max.z;
  const offCabinet = floorGap(stands, shelf);
  const turned = new Mat4().multiplyMatrices(toRoom, moved);
  const up = new Vec3(0, 1, 0).transformDirection(lectern.matrixWorld).transformDirection(turned);
  const page = new Vec3(0, 1, 0).transformDirection(top.matrixWorld).transformDirection(turned).setY(0).normalize();
  const middle = stands.getCenter(new Vec3()).negate().setY(0).normalize();
  const facing = page.dot(middle);
  const cm = (m: number) => (m * 100).toFixed(1);
  lines.push(`the lectern: ${cm(offSide)} cm off the east wall, ${cm(offFront)} off the front, ${cm(offCabinet)} clear `
    + `of the scroll cabinet, standing ${up.y.toFixed(4)} upright, its book to the room's middle ${facing.toFixed(2)}`);
  if (offSide < CLEAR.wall || offFront < CLEAR.wall) {
    problems.push(`the lectern stands ${cm(Math.min(offSide, offFront))} cm off a wall: in its corner`);
  }
  if (offCabinet < CLEAR.cabinet) problems.push(`the lectern stands ${cm(offCabinet)} cm off the scroll cabinet`);
  if (up.y < CLEAR.square) problems.push('the lectern leans');
  if (facing < CLEAR.facing) problems.push(`the lectern's book faces away from the room (${facing.toFixed(2)})`);
}
