// What the castle's people take off and put down: a glove, a pair of boots, a cloak on its stand or its peg.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { gathered, inFolds } from './drapery';
import { Laid, newOutline, sawnOut } from './eased';
import { workedCloth } from './hangings';
import { board, fine, framed, raked, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { bent, vessel } from './wares';
import type { Worked } from './worked';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A gauntlet of leather lying on y, its fingers to -z, `hand` -1 a left one: its cuff flared and stitched in gold. */
export function glove(node: Node, mats: CastleMats, x: number, y: number, z: number, turn: number, hand: number): void {
  const one = framed(node, x, y, z, turn);
  add(one, shapes.sphere(0.05, 11, 7), mats.leather, 0, 0.017, 0).scale.set(0.86, 0.34, 1.06);
  for (let k = 0; k < 4; k++) {
    const long = [0.05, 0.062, 0.056, 0.042][k];
    const finger = fine(add(one, shapes.capsule(0.0105, long, 2, 6).rotateX(Math.PI / 2), mats.leather, hand * (k - 1.5) * -0.0205, 0.013, -0.052 - long / 2));
    finger.rotation.set(0.12, hand * (k - 1.5) * 0.07, 0);
  }
  const thumb = fine(add(one, shapes.capsule(0.012, 0.042, 2, 6).rotateX(Math.PI / 2), mats.leather, hand * 0.05, 0.015, -0.022));
  thumb.rotation.y = -hand * 0.75;
  const cuff = vessel(one, [[0.036, 0], [0.042, 0.03], [0.062, 0.1], [0.058, 0.1], [0.038, 0.03]], 0, 0.018, 0.034, mats.leather, 12);
  cuff.rotation.x = Math.PI / 2;
  cuff.scale.z = 0.34;
  const stitched = fine(add(one, shapes.torus(0.0595, 0.0026, 4, 16), mats.gold, 0, 0.018, 0.128));
  stitched.scale.y = 0.35;
}

/** A pair of riding boots stood at (x, z), their toes to +z, `high` at the knee. */
export function boots(node: Node, mats: CastleMats, x: number, z: number, high = 0.36): void {
  for (const side of [-1, 1]) {
    const one = framed(node, x + side * 0.09, 0, z + side * 0.012, side * 0.1);
    const shaft = [[0, 0.03], [0.05, 0.03], [0.052, 0.09], [0.046, 0.13], [0.058, high * 0.72], [0.062, high * 0.93], [0.07, high], [0.064, high],
      [0.052, high * 0.7], [0, high * 0.6]] as const;
    vessel(one, shaft, 0, 0, 0, mats.leather, 11);
    add(one, shapes.sphere(0.054, 10, 7), mats.leather, 0, 0.045, 0.075).scale.set(0.82, 0.72, 1.75);
    const sole = newOutline();
    sole.moveTo(-0.034, -0.045);
    sole.quadraticCurveTo(0, -0.064, 0.034, -0.045);
    sole.quadraticCurveTo(0.028, 0.03, 0.047, 0.1);
    sole.quadraticCurveTo(0.04, 0.17, side * -0.008, 0.178);
    sole.quadraticCurveTo(-0.04, 0.17, -0.047, 0.1);
    sole.quadraticCurveTo(-0.028, 0.03, -0.034, -0.045);
    add(one, sawnOut(sole, 0.014, 3, 0).rotateX(Math.PI / 2), mats.dark, 0, 0.011, 0);
    board(one, 0.066, 0.014, 0.066, 0, 0, -0.012, mats.dark);
    const strap = fine(add(one, shapes.torus(0.054, 0.007, 4, 12).rotateX(Math.PI / 2), mats.timber, 0, 0.12, 0.006));
    strap.rotation.x = 0.35;
    fine(board(one, 0.02, 0.018, 0.006, side * 0.05, 0.11, 0.012, mats.gold));
  }
}

/** A cloak hung by its collar from (x, y, z), `high` of it, clasped at the neck and falling in folds. */
export function cloak(node: Node, mats: CastleMats, material: Paint, x: number, y: number, z: number, high: number, r = 0.2, flat = 0.55): void {
  // (its shoulders fall out from the collar at once and it opens all the way to its hem: drawn in at its head it was a shut
  // umbrella, and as wide at the shoulder as at the hem a painted board)
  const wide = (down: number): number => 0.36 + 0.42 * Math.min(1, down * 4.5) ** 0.6 + 0.46 * down;
  const { material: laidIn, dye } = inFolds(mats, material);
  gathered(node, laidIn, x, y - high, z, high, (down) => r * wide(down), { folds: 8, deep: 0.24, flat: flat * 0.82, rows: 12, dye });
  const collar = add(node, shapes.torus(r * 0.36, r * 0.13, 6, 14).rotateX(Math.PI / 2), mats.leather, x, y - 0.01, z);
  collar.scale.set(1, 1, flat * 1.5);
  fine(add(node, shapes.sphere(0.017, 8, 6), mats.gold, x, y - 0.04, z + r * 0.5 * flat));
}

/** A velvet hat, its brim at y: turned up at one side, a gold band and a feather pinned by it. */
export function hat(node: Node, mats: CastleMats, material: Paint, y: number): void {
  const one = framed(node, 0, y, 0, -0.5);
  one.rotation.z = 0.1;
  vessel(one, [[0.09, 0.012], [0.15, 0.004], [0.165, 0.012], [0.15, 0.018], [0.1, 0.024], [0.098, 0.05], [0.128, 0.085], [0.118, 0.118], [0.06, 0.13],
    [0, 0.128]], 0, 0, 0, material, 22);
  fine(add(one, shapes.torus(0.1, 0.0075, 5, 22).rotateX(Math.PI / 2), mats.gold, 0, 0.032, 0));
  fine(add(one, shapes.sphere(0.017, 8, 6), mats.gold, 0.1, 0.045, 0.03));
  feather(one, mats, [V(0.1, 0.045, 0.035), V(0.128, 0.11, 0.005), V(0.118, 0.19, -0.06), V(0.05, 0.236, -0.15), V(-0.03, 0.212, -0.215)], 0.038);
}

/** A feather along `line` from its quill: a vane either side of its rib, combed back, notched here and there, its tip round. */
export function feather(node: Node, mats: CastleMats, line: Vec3[], wide: number): void {
  const spine = new shapes.CatmullRom3(line);
  fine(bent(node, line, 0.0028, mats.page, 18, 5));
  const steps = 26;
  for (const side of [-1, 1]) {
    const laid = new Laid();
    let last: number[] = [];
    for (let k = 0; k <= steps; k++) {
      const share = 0.16 + (k / steps) * 0.84;
      const at = spine.getPoint(share), along = spine.getTangent(share);
      const across = V(0, 1, 0).cross(along).normalize();
      const up = along.clone().cross(across).normalize();
      const full = Math.sin(Math.PI * Math.min(1, (k / steps) * 0.94 + 0.05)) ** 0.55 * (k % 7 === 5 ? 0.72 : 1);
      const edge = at.clone().addScaledVector(across, side * wide * full).addScaledVector(along, 0.018 * full).addScaledVector(up, -0.009 * full);
      const way = up.clone().addScaledVector(across, side * 0.35).normalize();
      const corners = [laid.corner(at, way, 0, share), laid.corner(edge, way, 1, share)];
      if (k) laid.quad(last[0], last[1], corners[1], corners[0], way);
      last = corners;
    }
    fine(add(node, laid.geometry(), mats.plume));
  }
}

/** A standard in its foot: a gilt spear at its staff's head, a worked cloth hung from the bar across it, its cords. */
export function standard(node: Node, mats: CastleMats, kind: Worked, wide: number): void {
  vessel(node, [[0, 0], [0.24, 0], [0.245, 0.03], [0.19, 0.055], [0.17, 0.1], [0.09, 0.135], [0.05, 0.2], [0.035, 0.2], [0, 0.18]], 0, 0, 0, mats.timber, 18);
  pole(node, V(0, 0.12, 0), V(0, 3.02, 0), 0.021, mats.timber, 9);
  vessel(node, [[0.03, 0], [0.03, 0.02], [0.014, 0.04], [0.032, 0.09], [0.02, 0.17], [0, 0.24]], 0, 3.0, 0, mats.gold, 8);
  const bar = framed(node, 0, 2.68, 0.045);
  workedCloth(bar, mats, wide, 1.72, kind);
  for (const side of [-1, 1]) {
    pole(node, V(0, 2.98, 0.02), V(side * (wide / 2 + 0.04), 2.7, 0.045), 0.007, mats.gold, 5);
    pole(bar, V(side * (wide / 2 + 0.05), 0, 0), V(side * (wide / 2 + 0.05), -0.5, 0.012), 0.006, mats.gold, 5);
    vessel(bar, [[0, 0], [0.026, 0], [0.02, 0.06], [0.006, 0.075]], side * (wide / 2 + 0.05), -0.57, 0.012, mats.gold, 8);
  }
}

/** A row of pegs on a wall with cloaks on them, `wide` about x, its rail at y. */
export function cloakPegs(node: Node, mats: CastleMats, wide: number, y: number, worn: readonly (Paint | null)[]): void {
  board(node, wide, 0.12, 0.034, 0, y - 0.06, 0.017, mats.timber);
  worn.forEach((material, k) => {
    const x = (k - (worn.length - 1) / 2) * (wide / worn.length);
    raked(node, 'short', 0.018, V(x, y, 0.03), V(x, y + 0.04, 0.17), mats.planks, 7);
    if (material) cloak(node, mats, material, x, y - 0.01, 0.13, 1.18, 0.2, 0.55);
    else pole(node, V(x, y + 0.02, 0.1), V(x, y - 0.02, 0.1), 0.003, mats.sack, 4);
  });
}
