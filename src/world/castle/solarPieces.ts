// The solar's own furniture (upperRooms.ts stands it): the loom with the cloth so far, and the harp.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { Laid, newOutline, sawnOut } from './eased';
import { board, boss, crest, fine, framed, frieze, raked, relief, stud, turned, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { wovenLength } from './rugs';
import { vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const HALF_PI = Math.PI / 2;

/** A beam lying across the loom at (y, z), wound `thick` with `material` between its ends, a ratchet at one. */
function beam(node: Node, mats: CastleMats, y: number, z: number, thick: number, material: Paint): void {
  add(node, shapes.cylinder(0.05, 0.05, 1.86, 12).rotateZ(HALF_PI), mats.planks, 0, y, z);
  if (thick) vessel(node, [[0.05, -0.74], [thick, -0.735], [thick * 1.02, 0], [thick, 0.735], [0.05, 0.74]], 0, y, z, material, 16).rotation.z = HALF_PI;
  for (const side of [-1, 1]) {
    fine(add(framed(node, side * 0.965, y, z, HALF_PI), sawnOut(ratchet(0.098), 0.026, 1), mats.timber, 0, 0, 0));
    fine(vessel(node, [[0, -0.022], [0.026, -0.02], [0.03, -0.012], [0.03, 0.012], [0.026, 0.02], [0, 0.022]], side * 0.965, y, z, mats.gold, 12)).rotation.z = HALF_PI;
  }
}

/** A ratchet's wheel: sixteen teeth leaning one way about four openings. */
function ratchet(r: number): ReturnType<typeof newOutline> {
  const wheel = newOutline();
  const teeth = 16;
  const on = (out: number, turn: number): [number, number] => [Math.cos(turn) * out, Math.sin(turn) * out];
  wheel.moveTo(...on(r, 0));
  for (let k = 0; k < teeth; k++) {
    wheel.lineTo(...on(r * 0.86, (TAU * (k + 0.12)) / teeth));
    wheel.lineTo(...on(r, (TAU * (k + 1)) / teeth));
  }
  for (let k = 0; k < 4; k++) {
    const hole = new shapes.Path();
    hole.absarc(...on(r * 0.52, (TAU * (k + 0.5)) / 4), r * 0.17, 0, TAU, true);
    wheel.holes.push(hole);
  }
  return wheel;
}

/** The loom, its weaver at +z: a carved frame, the warp down it from its beam, two heddles, a beater, and the cloth so far. */
export function loom(node: Node, mats: CastleMats): void {
  for (const x of [-0.86, 0.86]) {
    const out = Math.sign(x);
    for (const [z, high] of [[-0.45, 1.8], [0.45, 1.02]]) {
      board(node, 0.1, high, 0.1, x, 0.03, z, mats.planks, { ease: 0.01 });
      turned(node, 'bun', 0.06, 0.04, x, 0, z, mats.timber, 10);
      turned(node, 'finial', 0.058, 0.15, x, high + 0.03, z, z < 0 ? mats.gold : mats.timber, 10);
    }
    board(node, 0.06, 0.12, 0.8, x, 0.3, 0, mats.planks);
    frieze(node, mats, 'braid', 0.76, 0.085, x + out * 0.03, 0.36, 0, { turn: out * HALF_PI });
    raked(node, 'post', 0.034, V(x, 0.98, 0.42), V(x, 1.66, -0.42), mats.timber, 9);
    // (a panel from post to post, let into the rail under it)
    board(node, 0.04, 0.43, 0.82, x, 0.41, 0, mats.planks);
    board(node, 0.06, 0.05, 0.8, x, 0.83, 0, mats.timber);
    relief(node, mats, 'lozenge', 0.3, 0.3, x + out * 0.02, 0.625, 0, { turn: out * HALF_PI });
  }
  board(node, 1.66, 0.15, 0.05, 0, 1.62, -0.45, mats.planks);
  frieze(node, mats, 'vine', 1.6, 0.11, 0, 1.695, -0.425);
  crest(node, 1.3, 0.2, 0.04, 0, 1.77, -0.45, mats.planks);
  boss(node, mats, 'star', 0.065, 0, 1.88, -0.43);
  board(node, 1.66, 0.12, 0.05, 0, 0.32, -0.45, mats.planks);
  board(node, 1.66, 0.1, 0.05, 0, 0.32, 0.45, mats.planks);
  frieze(node, mats, 'arcade', 1.6, 0.08, 0, 0.37, 0.475);
  beam(node, mats, 1.52, -0.52, 0.072, mats.canvas);
  beam(node, mats, 0.9, 0.5, 0, mats.canvas);
  beam(node, mats, 0.55, 0.4, 0.1, mats.madder);
  // --- the warp from its beam to the cloth, and the cloth over its breast beam and down to its roll ---
  const [high, fell] = [V(0, 1.585, -0.5), V(0, 1.12, 0.17)];
  // (in ends a finger wide: a thread's own width is lost from a step away)
  const out = V(0, fell.z - high.z, high.y - fell.y).normalize();
  for (const [material, dyed] of [[mats.canvas, false], [mats.madder, true]] as const) {
    const laid = new Laid();
    for (let k = 0; k < 40; k++) {
      if ((k % 5 === 2) !== dyed) continue;
      const x = -0.7 + (k * 1.4) / 39;
      const [a, b, c, d] = ([[-1, high, 0], [1, high, 0], [1, fell, 1], [-1, fell, 1]] as const)
        .map(([side, { y, z }, v]) => laid.corner(V(x + side * 0.0065, y, z), out, side * 0.01, v));
      laid.quad(a, b, c, d, out);
    }
    fine(add(node, laid.geometry(), material));
  }
  wovenLength(node, mats, 1.42, [V(0, 0.56, 0.505), V(0, 0.88, 0.555), V(0, 0.945, 0.53), V(0, 0.958, 0.48), fell]);
  // --- two heddles hung from the frame, the beater before them ---
  [-0.16, -0.06].forEach((z, k) => {
    const y = 1.26 - z * 0.6 + k * 0.03;
    for (const up of [-0.16, 0.16]) board(node, 1.5, 0.026, 0.018, 0, y + up - 0.013, z, mats.planks);
    for (let one = 0; one < 22; one++) fine(pole(node, V(-0.7 + one * 0.0666 + k * 0.03, y - 0.15, z), V(-0.7 + one * 0.0666 + k * 0.03, y + 0.15, z), 0.0018,
      mats.canvas, 3));
    for (const side of [-1, 1]) pole(node, V(side * 0.5, y + 0.17, z), V(side * 0.5, 1.64, -0.42), 0.004, mats.sack, 4);
  });
  for (const up of [-0.1, 0.1]) board(node, 1.59, 0.045, 0.044, 0, 1.2 + up - 0.02, 0.08, mats.timber);
  for (let one = 0; one < 30; one++) fine(board(node, 0.004, 0.17, 0.01, -0.72 + one * 0.0497, 1.115, 0.08, mats.planks, { ease: 0 }));
  for (const side of [-1, 1]) board(node, 0.04, 1.0, 0.035, side * 0.78, 0.3, 0.08, mats.timber);
  // (her shuttle on the cloth, and the treadles)
  const shuttle = newOutline();
  shuttle.moveTo(-0.16, 0);
  shuttle.quadraticCurveTo(-0.06, 0.036, 0, 0.034);
  shuttle.quadraticCurveTo(0.06, 0.036, 0.16, 0);
  shuttle.quadraticCurveTo(0.06, -0.036, 0, -0.034);
  shuttle.quadraticCurveTo(-0.06, -0.036, -0.16, 0);
  const lying = add(node, sawnOut(shuttle, 0.024, 4), mats.planks, 0.3, 1.01, 0.43);
  lying.rotation.set(-HALF_PI + 0.46, 0, 0.2);
  for (const x of [-0.42, -0.14, 0.14, 0.42]) {
    const tread = board(node, 0.085, 0.026, 0.82, x, 0.13, 0.02, mats.planks);
    tread.rotation.x = 0.1 + (x > 0 ? 0.05 : 0);
  }
  stud(node, 0, 0.37, 0.476, 0.02, mats.gold);
}

/** The harp on its foot, its column to -z: a tapering soundbox with its gilt star, a turned column, a swan's neck, 25 strings. */
export function harp(node: Node, mats: CastleMats): void {
  board(node, 0.4, 0.06, 0.66, 0, 0.03, 0.02, mats.timber, { ease: 0.016 });
  for (const side of [-1, 1]) for (const z of [-0.24, 0.28]) turned(node, 'bun', 0.05, 0.036, side * 0.15, 0, z, mats.gold, 10);
  board(node, 0.28, 0.07, 0.3, 0, 0.085, -0.14, mats.timber, { ease: 0.012 });
  const [foot, crown] = [V(0, 0.14, -0.14), V(0, 1.28, 0.36)];
  const box = framedAlong(node, foot, crown);
  const long = foot.distanceTo(crown);
  const face = newOutline();
  face.moveTo(-0.17, 0);
  face.lineTo(0.17, 0);
  face.lineTo(0.065, long);
  face.lineTo(-0.065, long);
  add(box, sawnOut(face, 0.026, 2), mats.planks, 0, 0, -0.03);
  add(box, shapes.cylinder(0.068, 0.172, long, 14, 1, false, -HALF_PI, Math.PI), mats.planks, 0, long / 2, -0.022).scale.z = 0.86;
  const seam = frieze(box, mats, 'pearls', long - 0.1, 0.04, 0, long / 2, -0.043, { turn: Math.PI });
  seam.rotation.set(0, Math.PI, HALF_PI);
  for (const [up, r] of [[0.24, 0.044], [0.62, 0.032]]) for (const side of [-1, 1]) boss(box, mats, 'star', r, side * 0.075 * (1 - up * 0.35), up, -0.043,
    { turn: Math.PI });
  // --- its column and its neck ---
  const [low, high] = [V(0, 0.15, -0.3), V(0, 1.6, -0.46)];
  raked(node, 'post', 0.044, low, high, mats.gold, 14);
  raked(node, 'finial', 0.07, high.clone().add(V(0, -0.02, 0)), high.clone().add(V(0, 0.2, -0.02)), mats.gold, 12);
  const line = new shapes.CatmullRom3([V(0, 1.6, -0.45), V(0, 1.68, -0.33), V(0, 1.56, -0.14), V(0, 1.42, 0.06), V(0, 1.4, 0.24), V(0, 1.31, 0.37)]);
  const neck = add(node, shapes.tube(line, 22, 0.043, 10, false), mats.planks);
  neck.scale.x = 0.8;
  for (const side of [-1, 1]) fine(add(node, shapes.tube(line, 22, 0.01, 5, false), mats.gold, side * 0.036, 0, 0));
  const strings = 25;
  for (let k = 0; k < strings; k++) {
    const share = (k + 1) / (strings + 1);
    const from = foot.clone().lerp(crown, 0.06 + share * 0.86).add(V(0, 0.018, -0.045));
    const to = line.getPoint(0.12 + share * 0.76);
    const string = fine(pole(node, from, to, 0.0014 + (1 - share) * 0.0014, k % 7 === 0 ? mats.madder : k % 7 === 3 ? mats.velvet : mats.canvas, 4));
    string.receiveShadow = false;
    fine(pole(node, V(-0.03, to.y, to.z), V(0.055, to.y, to.z), 0.0042, mats.gold, 5));
  }
}
/** A frame at `from`, its y along to `to`. */
function framedAlong(node: Node, from: Vec3, to: Vec3): Node {
  const one = new Node();
  one.position.copy(from);
  one.quaternion.setFromUnitVectors(V(0, 1, 0), to.clone().sub(from).normalize());
  node.add(one);
  return one;
}
