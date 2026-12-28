// What's hung about Highwarden, indoors and out: its lanterns, its banners on their poles, and the cloths the wind stirs.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import type { Updater } from '../propKit';
import { keepApart } from '../rooms';
import { board, fine, turned } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { vessel } from './wares';

/** A lantern standing on y or hung by its ring: six panes in iron under a hipped cap, a gilt knob on it. */
export function cage(parent: Node, mats: CastleMats, x: number, y: number, z: number): void {
  const sides = 6;
  fine(add(parent, shapes.cylinder(0.082, 0.068, 0.2, sides), mats.window, x, y + 0.1, z));
  vessel(parent, [[0, -0.045], [0.045, -0.045], [0.06, -0.03], [0.115, -0.025], [0.118, -0.008], [0.09, 0]], x, y, z, mats.iron, sides);
  vessel(parent, [[0.122, 0.198], [0.13, 0.212], [0.085, 0.262], [0.05, 0.3], [0.056, 0.31], [0.03, 0.335], [0, 0.335]], x, y, z, mats.iron, sides);
  for (let k = 0; k < sides; k++) {
    const angle = (TAU * k) / sides;
    const [out, foot] = [0.088, 0.074];
    fine(pole(parent, new Vec3(x + Math.sin(angle) * foot, y - 0.01, z + Math.cos(angle) * foot), new Vec3(x + Math.sin(angle) * out, y + 0.205,
      z + Math.cos(angle) * out),
      0.0075, mats.iron, 5));
    fine(add(parent, shapes.sphere(0.011, 6, 4), mats.gold, x + Math.sin(angle) * 0.124, y + 0.198, z + Math.cos(angle) * 0.124));
  }
  fine(turned(parent, 'knob', 0.022, 0.04, x, y + 0.33, z, mats.gold, 8));
  fine(add(parent, shapes.torus(0.028, 0.006, 5, 12), mats.iron, x, y + 0.39, z));
  fine(turned(parent, 'finial', 0.018, 0.05, x, y - 0.043, z, mats.gold, 7)).rotation.x = Math.PI;
}

/** how far down a banner its tails begin: just under its border (`bannerCloth`) */
const TAILS = 0.83;

/** A banner hung on a wall's face (its frame: the face at z = 0, out to +z) from a pole on two iron arms, corded. */
export function banner(parent: Node, x: number, y: number, z: number, wide: number, long: number, mats: CastleMats, updaters: Updater[]): void {
  const hung = new Node();
  hung.position.set(x, y, z);
  parent.add(hung);
  const cloth = add(hung, shapes.plane(wide, long, 6, 12).translate(0, -long / 2, 0), mats.banner);
  const { position } = cloth.geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const [px, py] = [position.getX(i), position.getY(i)];
    // (under its border the cloth is cut away up its middle into two tails)
    const tail = Math.max(0, (-py / long - TAILS) / (1 - TAILS)) * (1 - Math.abs(px) / (wide / 2));
    position.setXYZ(i, px, py + tail * long * (1 - TAILS) * 0.86, 0.035 * Math.sin(px * 7) * Math.min(1, -py / long * 2));
  }
  cloth.geometry.computeVertexNormals();
  cloth.name = 'cloth';
  // (a gilt fringe along both tails, sewn to the front of the cut edge as it lies)
  for (const side of [-1, 1]) {
    const edge = Array.from({ length: 4 }, (_, k) => {
      const px = (side * wide * k) / 6;
      return new Vec3(px, -long * (1 - (1 - TAILS) * 0.86 * (1 - (k / 3))), 0.035 * Math.sin(px * 7) + 0.021);
    });
    for (let k = 1; k < edge.length; k++) fine(pole(hung, edge[k - 1], edge[k], 0.016, mats.straw, 6));
  }
  add(hung, shapes.cylinder(0.03, 0.03, wide + 0.22, 8).rotateZ(Math.PI / 2), mats.timber);
  for (const side of [-1, 1]) {
    const end = side * (wide / 2 + 0.1);
    turned(hung, 'finial', 0.055, 0.17, end, 0, 0, mats.gold, 10).rotation.z = side * -Math.PI / 2;
    // (a cord from each end, tasselled)
    fine(add(hung, shapes.torus(0.034, 0.011, 5, 10).rotateY(Math.PI / 2), mats.gold, end - side * 0.045, 0, 0));
    fine(pole(hung, new Vec3(end - side * 0.045, -0.02, 0.03), new Vec3(end - side * 0.04, -0.62, 0.035), 0.008, mats.straw, 5));
    fine(add(hung, shapes.cone(0.032, 0.15, 8), mats.straw, end - side * 0.04, -0.68, 0.035));
    fine(add(hung, shapes.sphere(0.024, 7, 5), mats.gold, end - side * 0.04, -0.61, 0.035));
  }
  for (let k = -2; k <= 2; k++) fine(add(hung, shapes.torus(0.036, 0.012, 5, 10).rotateY(Math.PI / 2), mats.gold, (k * wide) / 4.4, 0, 0));
  keepApart(hung);
  billows(hung, updaters, x * 1.7 + z);
}

/** A cloth hung before a wall, which the wind lifts away from it (+z) and lets fall straight, never into it. */
function billows(node: Node, updaters: Updater[], phase: number, by = 0.06): void {
  updaters.push((_dt, t) => {
    const lift = 0.5 + 0.35 * Math.sin(t * 1.1 + phase) + 0.15 * Math.sin(t * 2.3 + phase * 2);
    node.rotation.x = -by * lift;
  });
}

/** A lamp's post of turned oak in a dressed stone, an iron arm out of it scrolled under, its lantern hung at (0.4, 2.02). */
export function lampPost(node: Node, mats: CastleMats): void {
  vessel(node, [[0, 0], [0.21, 0], [0.215, 0.05], [0.18, 0.1], [0.165, 0.24], [0.185, 0.27], [0.18, 0.31], [0.12, 0.33], [0, 0.33]], 0, 0, 0, mats.trim, 8);
  turned(node, 'post', 0.058, 2.1, 0, 0.32, 0, mats.timber, 10);
  for (const y of [0.36, 2.2]) fine(add(node, shapes.cylinder(0.064, 0.064, 0.045, 10), mats.iron, 0, y, 0));
  turned(node, 'finial', 0.05, 0.16, 0, 2.42, 0, mats.gold, 9);
  board(node, 0.5, 0.032, 0.028, 0.22, 2.4, 0, mats.iron, { ease: 0.005 });
  // (the scroll under it, and its curled end)
  const scroll = Array.from({ length: 9 }, (_, k) => {
    const share = k / 8;
    return new Vec3(0.05 + 0.3 * share, 2.12 + 0.26 * Math.sin((share * Math.PI) / 2), 0);
  });
  for (let k = 1; k < scroll.length; k++) fine(pole(node, scroll[k - 1], scroll[k], 0.011, mats.iron, 6));
  fine(add(node, shapes.torus(0.04, 0.01, 5, 14, 5), mats.iron, 0.1, 2.32, 0));
  fine(add(node, shapes.torus(0.03, 0.009, 5, 12, 4.6), mats.iron, 0.475, 2.445, 0));
  cage(node, mats, 0.4, 2.0, 0);
}
