// The Marshal's arms as they stand over her gate and her door: a blue shield in a stone border, her star on it in gilt over
// three bars, a crown of walls above.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { newOutline, sawnOut } from './eased';
import { fine } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';

/** A heater shield's outline, `half` wide each side of the middle. */
function heater(half: number): ReturnType<typeof newOutline> {
  const outline = newOutline();
  outline.moveTo(-half, half * 1.05);
  outline.lineTo(half, half * 1.05);
  outline.lineTo(half, -half * 0.15);
  outline.quadraticCurveTo(half * 0.9, -half, 0, -half * 1.4);
  outline.quadraticCurveTo(-half * 0.9, -half, -half, -half * 0.15);
  outline.lineTo(-half, half * 1.05);
  return outline;
}

/** A star of `points`, `r` out to its tips. */
export function starOf(r: number, points: number, inner: number, deep: number): ReturnType<typeof sawnOut> {
  const outline = newOutline();
  for (let k = 0; k <= points * 2; k++) {
    const angle = (TAU * k) / (points * 2), out = k % 2 ? r * inner : r;
    if (k) outline.lineTo(Math.sin(angle) * out, Math.cos(angle) * out);
    else outline.moveTo(0, out);
  }
  return sawnOut(outline, deep, 1, deep * 0.3);
}

/** Her arms on a wall's face about (x, y), z = its face, the shield `half` wide each side of its middle. */
export function arms(parent: Node, mats: CastleMats, x: number, y: number, z: number, half: number): void {
  const node = new Node();
  node.position.set(x, y, z);
  node.scale.setScalar(half);
  parent.add(node);
  add(node, sawnOut(heater(1.16), 0.26, 6, 0.05), mats.trim, 0, 0, 0.1);
  fine(add(node, sawnOut(heater(1), 0.1, 6, 0.03), mats.blue, 0, 0, 0.24));
  fine(add(node, starOf(0.66, 8, 0.42, 0.12), mats.gold, 0, 0.12, 0.32));
  fine(add(node, shapes.sphere(0.17, 12, 8).scale(1, 1, 0.5), mats.red, 0, 0.12, 0.38));
  for (const side of [-1, 1]) fine(add(node, starOf(0.17, 5, 0.42, 0.07), mats.gold, side * 0.68, 0.78, 0.31));
  // (the crown of walls on it)
  add(node, shapes.box(1.7, 0.22, 0.34), mats.trim, 0, 1.38, 0.12);
  for (let k = -2; k <= 2; k++) add(node, shapes.box(0.22, 0.26, 0.34), mats.trim, k * 0.36, 1.6, 0.13);
}
