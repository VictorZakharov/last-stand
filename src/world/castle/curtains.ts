// What's hung in the upper rooms for warmth: a pair of wool curtains tied back at each of their windows, and the arrases
// on the backs of the hall's walls, the pass by moonlight and the valley by day (surfaces.ts paints both). Each in its
// wall's frame, the wall's face at z = 0 and the room to +z, so it goes as its wall is cut away.
import { Mesh, Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fine, turned, type Paint } from './joinery';
import { add, block, pole } from './kit';
import type { CastleMats } from './mats';

/** the curtains (m): how long they fall, how far off the wall they hang, half their rod; an arras's cloth */
const CURTAIN = { long: 2.2, off: 0.23, half: 0.99 };
const ARRAS = { wide: 2.14, long: 1.89 };

/** A curtain's cloth on its `side`, from `top` to `bottom` of its fall (0 to 1), drawn in to its cord two thirds down, and
 *  stood `proud` off its own face (m): a braid lies along the folds, not in front of them. */
function drawnBack(side: number, top: number, bottom: number, proud = 0): Geometry {
  const cloth = shapes.plane(1, 1, 14, bottom - top > 0.5 ? 12 : 1);
  const { position } = cloth.attributes;
  for (let k = 0; k < position.count; k++) {
    const across = position.getX(k);
    const down = top + (bottom - top) * (0.5 - position.getY(k));
    const tied = Math.exp(-(((down - 0.65) * 5) ** 2));
    const x = side * (0.548 + 0.16 * tied) + across * (0.58 - 0.41 * tied);
    const y = -down * CURTAIN.long + 0.019 * down * Math.cos(across * 19);
    position.setXYZ(k, x, y, CURTAIN.off + 0.058 * Math.sin(across * 20) * (1 - 0.68 * tied));
  }
  cloth.computeVertexNormals();
  const { normal } = cloth.attributes;
  for (let k = 0; k < position.count && proud; k++) {
    position.setXYZ(k, position.getX(k) + normal.getX(k) * proud, position.getY(k), position.getZ(k) + normal.getZ(k) * proud);
  }
  return cloth;
}

/** A pair of curtains over a window about x, their rod at y: tied back on tasselled cords, braided along their hems. */
export function windowCurtains(node: Node, mats: CastleMats, x: number, y: number, wool: Paint): void {
  const rod = CURTAIN.off - 0.02;
  pole(node, new Vec3(x - CURTAIN.half, y, rod), new Vec3(x + CURTAIN.half, y, rod), 0.02, mats.timber, 8);
  for (const side of [-1, 1]) {
    const knob = turned(node, 'finial', 0.045, 0.13, x + side * CURTAIN.half, y, rod, mats.gold, 9);
    knob.rotation.z = side * -Math.PI / 2;
    pole(node, new Vec3(x + side * 0.9, y - 0.05, 0), new Vec3(x + side * 0.9, y, rod), 0.012, mats.iron, 6);
    add(node, drawnBack(side, 0, 1), wool, x, y, 0);
    fine(add(node, drawnBack(side, 0.944, 0.969, 0.009), mats.straw, x, y, 0));
    const tie = y - 0.65 * CURTAIN.long;
    // (a cord lies flat round the cloth: a round ring stood about it)
    fine(add(node, shapes.torus(0.095, 0.016, 6, 16).rotateX(Math.PI / 2).scale(1, 1.3, 0.4), mats.gold, x + side * 0.71, tie, CURTAIN.off));
    fine(turned(node, 'knob', 0.03, 0.05, x + side * 0.71, tie - 0.07, CURTAIN.off + 0.046, mats.gold, 8));
    fine(add(node, shapes.cone(0.034, 0.13, 8), mats.gold, x + side * 0.71, tie - 0.12, CURTAIN.off + 0.046));
  }
}

/** An arras on a wall, the middle of its cloth at y: its loops, its rod on two brackets, a tassel under each loop. */
export function arras(node: Node, mats: CastleMats, y: number, shown: Paint): Mesh {
  const cloth = shapes.plane(ARRAS.wide, ARRAS.long, 48, 8);
  const { position } = cloth.attributes;
  for (let k = 0; k < position.count; k++) {
    const [across, up] = [position.getX(k), position.getY(k)];
    position.setXYZ(k, across, up - 0.038 * Math.cos(across * 4), 0.079 + 0.026 * Math.cos(across * 17 + up * 0.33));
  }
  cloth.computeVertexNormals();
  const rod = y + 1.024;
  pole(node, new Vec3(-1.22, rod, 0.073), new Vec3(1.22, rod, 0.073), 0.026, mats.timber, 9);
  for (const side of [-1, 1]) {
    const knob = turned(node, 'finial', 0.05, 0.14, side * 1.21, rod, 0.073, mats.gold, 10);
    knob.rotation.z = side * -Math.PI / 2;
    block(node, 0.05, 0.13, 0.1, side * 1.15, rod - 0.09, 0.05, mats.iron);
  }
  for (let k = -3; k <= 3; k++) {
    fine(block(node, 0.088, 0.19, 0.012, k * 0.32, y + 0.875, 0.108, mats.straw));
    const tassel = fine(add(node, shapes.cone(0.03, 0.12, 7), mats.straw, k * 0.32, y - 0.99 - 0.038 * Math.cos(k * 1.28), 0.08));
    tassel.rotation.y = k;
  }
  return add(node, cloth, shown, 0, y, 0);
}
