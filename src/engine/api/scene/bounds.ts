// A node's box in the world: every mesh under it, each by its geometry's box (or, `precise`, its every vertex) moved
// by its world matrix. Three's `Box3.setFromObject` and `expandByObject`, kept apart from the maths, which know no
// nodes.
import { Box3, type Mat4, Vec3 } from '../math/index.ts';
import type { Mesh } from './mesh.ts';
import type { Node } from './node.ts';

const scratchBox = new Box3();
const scratchPoint = new Vec3();

/** Whether `node` draws a geometry of its own. */
function isMesh(node: Node): node is Mesh {
  return (node as Mesh).isMesh === true;
}

/** Exact bounds of packed positions under an affine transform. With independent axes, extrema
 *  commute with scale and translation, so only two points need transforming, even with reflections.
 *  With rotation or shear, reduce the transformed coordinates directly. */
function growPacked(box: Box3, values: Float32Array, world: Mat4): void {
  if (!values.length) return;
  const elements = world.elements;
  const separate = elements[1] === 0 && elements[2] === 0 && elements[4] === 0
    && elements[6] === 0 && elements[8] === 0 && elements[9] === 0;
  let lowX = Infinity, lowY = Infinity, lowZ = Infinity;
  let highX = -Infinity, highY = -Infinity, highZ = -Infinity;
  for (let i = 0; i < values.length; i += 3) {
    const x = values[i], y = values[i + 1], z = values[i + 2];
    const px = separate ? x : elements[0] * x + elements[4] * y + elements[8] * z + elements[12];
    const py = separate ? y : elements[1] * x + elements[5] * y + elements[9] * z + elements[13];
    const pz = separate ? z : elements[2] * x + elements[6] * y + elements[10] * z + elements[14];
    lowX = Math.min(lowX, px);
    lowY = Math.min(lowY, py);
    lowZ = Math.min(lowZ, pz);
    highX = Math.max(highX, px);
    highY = Math.max(highY, py);
    highZ = Math.max(highZ, pz);
  }
  scratchPoint.set(lowX, lowY, lowZ);
  if (separate) scratchPoint.applyMatrix4(world);
  box.expandByPoint(scratchPoint);
  scratchPoint.set(highX, highY, highZ);
  if (separate) scratchPoint.applyMatrix4(world);
  box.expandByPoint(scratchPoint);
}

/** `box` grown to hold `node` and everything under it in the world (`precise`: by each vertex, not each geometry's
 *  box turned, which can reach past the vertices); the box. */
export function growByNode(box: Box3, node: Node, precise = false): Box3 {
  node.traverse((each) => {
    if (!isMesh(each)) return;
    const geometry = each.geometry;
    const position = geometry.getAttribute('position');
    if (precise && position) {
      const world = each.matrixWorld;
      const elements = world.elements;
      if (position.itemSize === 3 && !position.normalized && position.array instanceof Float32Array
        && elements[3] === 0 && elements[7] === 0 && elements[11] === 0 && elements[15] === 1) {
        growPacked(box, position.array, world);
        return;
      }
      for (let i = 0; i < position.count; i++) {
        scratchPoint.fromBufferAttribute(position, i).applyMatrix4(world);
        box.expandByPoint(scratchPoint);
      }
      return;
    }
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (!geometry.boundingBox) return;
    scratchBox.copy(geometry.boundingBox).applyMatrix4(each.matrixWorld);
    box.union(scratchBox);
  });
  return box;
}

/** `box` made the world's box round `node` and everything under it (three's `Box3.setFromObject`); the box. */
export function boundsOf(node: Node, box: Box3 = new Box3(), precise = false): Box3 {
  box.makeEmpty();
  return growByNode(box, node, precise);
}
