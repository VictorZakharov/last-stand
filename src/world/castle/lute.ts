// A lute lying on its back: its bowl of nine ribs, a soundboard with a cut rose, its neck, the pegbox bent back.
import { Vec2, Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { newOutline, sawnOut } from './eased';
import { board, fine, framed } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** half as wide as its body is, from its foot (0) to where the neck begins (1) */
const HALF = [0, 0.085, 0.127, 0.146, 0.152, 0.146, 0.128, 0.102, 0.07, 0.036] as const;
const LONG = 0.42, DEEP = 0.62;

/** A lute, its strings up and its neck to -z, its bowl's foot at y 0. */
export function lute(node: Node, mats: CastleMats): void {
  const one = framed(node, 0, HALF[4] * DEEP, 0);
  const along = (k: number): number => 0.2 - (k / (HALF.length - 1)) * LONG;
  // --- the bowl: half a turned pear, its ribs in two woods ---
  const ribs = 9;
  for (let k = 0; k < ribs; k++) {
    const profile = HALF.map((r, at) => new Vec2(r, (at / (HALF.length - 1)) * LONG));
    const rib = shapes.lathe(profile, 2, Math.PI / 2 + (k / ribs) * Math.PI, Math.PI / ribs).rotateX(-Math.PI / 2).scale(1, DEEP, 1);
    add(one, rib, k % 2 ? mats.planks : mats.timber, 0, 0, 0.2);
  }
  const face = newOutline();
  face.moveTo(0, along(0));
  const edge = new shapes.CatmullRom3([...HALF.map((r, k) => V(r, along(k), 0))]).getPoints(26);
  edge.forEach(({ x, y }) => face.lineTo(x, y));
  [...edge].reverse().forEach(({ x, y }) => face.lineTo(-x, y));
  const rose = new shapes.Path();
  rose.absarc(0, -0.03, 0.034, 0, Math.PI * 2, true);
  face.holes.push(rose);
  // (its outline drawn with +y to the player's foot: laid down, that is +z)
  add(one, sawnOut(face, 0.006, 14, 0.001).rotateX(Math.PI / 2), mats.crumb, 0, 0.003, 0);
  for (let k = 0; k < 4; k++) fine(board(one, 0.066, 0.002, 0.0035, 0, 0.0005, -0.03, mats.timber, { ease: 0 })).rotation.y = (k * Math.PI) / 4;
  fine(add(one, shapes.torus(0.035, 0.003, 5, 26).rotateX(Math.PI / 2), mats.timber, 0, 0.0068, -0.03));
  fine(board(one, 0.11, 0.009, 0.014, 0, 0.0062, 0.135, mats.timber, { ease: 0.003 }));
  // --- the neck, its frets, the pegbox bent back from it ---
  board(one, 0.056, 0.024, 0.3, 0, -0.0162, -0.35, mats.timber, { ease: 0.008 });
  for (let k = 0; k < 7; k++) fine(board(one, 0.057, 0.0022, 0.0026, 0, 0.0078, -0.235 - k * 0.033 * (1 - k * 0.035), mats.canvas, { ease: 0 }));
  const box = framed(one, 0, -0.004, -0.5);
  box.rotation.x = -1.35;
  board(box, 0.05, 0.026, 0.17, 0, -0.02, -0.08, mats.planks, { ease: 0.006 });
  for (let k = 0; k < 6; k++) for (const side of [-1, 1]) fine(pole(box, V(side * 0.022, -0.006, -0.025 - k * 0.022),
    V(side * 0.052, -0.006, -0.025 - k * 0.022), 0.0038, mats.timber, 5));
  for (let k = 0; k < 6; k++) {
    const x = (k - 2.5) * 0.0075;
    fine(pole(one, V(x * 1.6, 0.0155, 0.133), V(x, 0.0125, -0.498), 0.0009, mats.canvas, 3)).receiveShadow = false;
  }
}
