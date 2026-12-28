// What makes the keep's plainer rooms lived in: a shelf on a wall, the Marshal's long glass and the bench before it, and
// the curtained canopy over her bath. A thing on a wall has the wall's face at z = 0, the room to +z.
import { Attribute, type Geometry, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { newOutline, sawnOut } from './eased';
import { curtain, valance } from './drapery';
import { board, crest, cushion, fine, framed, frieze, SECTIONS, trim, turned, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** how deep a wall's shelf is, its board's middle off the wall (m) */
const SHELF = { deep: 0.27, off: 0.14 };

/** A shelf on a wall, `wide` about x, its board's top at y: on sawn brackets, a rail along its front edge under it. What's
 *  kept on it is laid by `fills`, in the shelf's own frame (its board's top at 0, its middle at z = 0). */
export function wallShelf(node: Node, mats: CastleMats, wide: number, y: number, fills: (shelf: Node) => void): void {
  board(node, wide, 0.032, SHELF.deep, 0, y - 0.032, SHELF.off, mats.planks, { ease: 0.008 });
  fine(board(node, wide - 0.06, 0.05, 0.016, 0, y - 0.084, SHELF.deep - 0.02, mats.timber, { ease: 0.004 }));
  board(node, wide - 0.06, 0.11, 0.022, 0, y - 0.144, 0.012, mats.timber, { ease: 0.005 });
  const outline = newOutline();
  outline.moveTo(0, 0);
  outline.lineTo(0.21, 0);
  outline.quadraticCurveTo(0.19, -0.11, 0.07, -0.16);
  outline.quadraticCurveTo(0.05, -0.2, 0, -0.27);
  outline.lineTo(0, 0);
  const count = Math.max(2, Math.round(wide / 0.95));
  for (let k = 0; k < count; k++) {
    const x = (k / (count - 1) - 0.5) * (wide - 0.3);
    add(framed(node, x, y - 0.033, 0.026, -Math.PI / 2), sawnOut(outline, 0.045, 5), mats.timber);
  }
  fills(framed(node, 0, y, SHELF.off));
}

/** `shape` as a looking glass, its face to +z: deep and pale, two sheens slanting over it. Nothing here mirrors a room, and
 *  polished steel's own cloudy picture read as grey sky. */
export function mirror(node: Node, mats: CastleMats, shape: Geometry, x: number, y: number, z: number): void {
  const { position } = shape.attributes;
  const colours = new Float32Array(position.count * 3);
  for (let k = 0; k < position.count; k++) {
    const slant = position.getX(k) + position.getY(k) * 0.55;
    const sheen = Math.exp(-(((slant - 0.08) / 0.07) ** 2)) + 0.55 * Math.exp(-(((slant + 0.12) / 0.03) ** 2));
    const pale = 0.2 + 0.05 * position.getY(k) + 0.2 * sheen;
    colours.set([pale * 0.88, pale * 0.97, pale * 1.06], k * 3);
  }
  shape.setAttribute('color', new Attribute(colours, 3));
  fine(add(node, shape, mats.glass, x, y, z)).name = 'looking glass';
}

/** A glass as tall as she is, hung between two turned posts so it tips, its face to +z, her wardrobe seen in it. */
export function longGlass(node: Node, mats: CastleMats): void {
  const [half, high] = [0.4, 1.5];
  for (const side of [-1, 1]) {
    board(node, 0.07, 0.06, 0.56, side * half, 0.03, 0, mats.timber, { ease: 0.016 });
    for (const z of [-0.23, 0.23]) turned(node, 'bun', 0.034, 0.034, side * half, 0, z, mats.timber, 10);
    turned(node, 'leg', 0.036, 0.62, side * half, 0.09, 0, mats.timber, 12);
    turned(node, 'post', 0.027, 0.78, side * half, 0.71, 0, mats.timber, 12);
    turned(node, 'finial', 0.036, 0.11, side * half, 1.49, 0, mats.gold, 10);
    fine(add(node, shapes.cylinder(0.012, 0.012, 0.07, 8).rotateZ(Math.PI / 2), mats.gold, side * (half - 0.04), 0.98, 0));
  }
  board(node, half * 2 - 0.06, 0.05, 0.05, 0, 0.12, 0, mats.timber, { ease: 0.012 });
  const glass = framed(node, 0, 0.98, 0);
  glass.rotation.x = -0.07;
  const [wide, low] = [half * 2 - 0.14, -0.74];
  for (const side of [-1, 1]) board(glass, 0.05, high - 0.02, 0.04, side * (wide / 2 - 0.025), low, 0, mats.timber, { ease: 0.012 });
  for (const y of [low, low + high - 0.07]) board(glass, wide - 0.1, 0.05, 0.036, 0, y, 0, mats.timber, { ease: 0.01 });
  board(glass, wide - 0.08, high - 0.1, 0.012, 0, low + 0.03, -0.006, mats.planks, { ease: 0 });
  fine(add(glass, shapes.plane(wide - 0.1, high - 0.12), mats.herGlass, 0, low + 0.04 + (high - 0.12) / 2, 0.0075)).name = 'looking glass';
  crest(glass, wide - 0.04, 0.12, 0.03, 0, low + high - 0.02, 0, mats.timber);
}

/** A backless bench before it, on four turned legs, buttoned down in `cover`. */
export function dressingBench(node: Node, mats: CastleMats, wide: number, cover: Paint): void {
  const deep = 0.46;
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) turned(node, 'leg', 0.036, 0.3, side * (wide / 2 - 0.07), 0, end * (deep / 2 - 0.07), mats.timber, 12);
    board(node, 0.036, 0.04, deep - 0.18, side * (wide / 2 - 0.07), 0.1, 0, mats.timber, { ease: 0.01 });
  }
  board(node, wide, 0.09, deep, 0, 0.3, 0, mats.timber, { ease: 0.012 });
  trim(node, SECTIONS.rail, wide, deep, 0.018, 0.04, 0, 0.35, -deep / 2, mats.timber);
  for (const turn of [0, Math.PI]) frieze(node, mats, 'braid', wide - 0.1, 0.06, 0, 0.345, (turn ? -1 : 1) * (deep / 2 + 0.001), { turn });
  for (const side of [-1, 1]) cushion(node, mats, wide / 2 - 0.02, 0.1, deep - 0.04, side * (wide / 4), 0.388, 0, cover);
}

/** A canopy over a bath, under a ceiling `node` is on: a frame `wide` by `deep`, its valance `drop` under the ceiling, and a
 *  curtain at each corner of its back (-z) drawn back and tied, down to `foot` under the ceiling: at all four, one always hung
 *  before whoever looked at the bath. Hung from its ring alone it was a lampshade. */
export function bathCanopy(node: Node, mats: CastleMats, wide: number, deep: number, drop: number, foot: number, cloth: Paint): void {
  for (const side of [-1, 1]) {
    board(node, wide, 0.07, 0.06, 0, -drop - 0.07, side * (deep / 2 - 0.03), mats.timber, { ease: 0.012 });
    board(node, 0.06, 0.07, deep - 0.12, side * (wide / 2 - 0.03), -drop - 0.07, 0, mats.timber, { ease: 0.012 });
    valance(node, mats, cloth, wide, 0.24, 0, -drop - 0.03, side * (deep / 2 + 0.012), side > 0 ? 0 : Math.PI);
    valance(node, mats, cloth, deep, 0.24, side * (wide / 2 + 0.012), -drop - 0.03, 0, side * Math.PI / 2);
    for (const end of [-1, 1]) {
      const [x, z] = [side * (wide / 2 - 0.08), end * (deep / 2 - 0.08)];
      if (end < 0) curtain(node, mats, cloth, x, -foot, z, foot - drop - 0.06, 0.1);
      board(node, 0.05, drop, 0.05, side * (wide / 2 - 0.03), -drop, end * (deep / 2 - 0.03), mats.timber, { ease: 0.01 });
      turned(node, 'finial', 0.035, 0.1, side * (wide / 2 - 0.03), -drop - 0.17, end * (deep / 2 - 0.03), mats.gold, 9);
    }
  }
  board(node, wide - 0.1, 0.014, deep - 0.1, 0, -drop - 0.018, 0, mats.canvas, { ease: 0 });
}
