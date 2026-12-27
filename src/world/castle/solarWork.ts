// The work left about the solar: dyed wool on its rack and on the swift, a hanging half worked in its frame, the harper's
// music on its stand, a finch in a gilt cage.
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { Laid } from './eased';
import { board, boss, crest, fine, framed, frieze, raked, turned, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { patchIn } from './sheet';
import { basket, bent, sheetOf, vessel } from './wares';
import { PLAIN_LINEN } from './woollens';
import { HANGING_SHEET, WORKED } from './worked';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A hank of wool hung over a rail at (x, y, z) that runs along x: a flat loop of strands, bound once, `long` down. */
function hank(node: Node, mats: CastleMats, x: number, y: number, z: number, long: number, dye: Paint): void {
  for (let k = 0; k < 4; k++) {
    const [across, out, down] = [(k - 1.5) * 0.017, 0.03 + (k % 2) * 0.007, long - ((k * 3) % 4) * 0.012];
    const loop = [V(x + across, y + 0.021, z), V(x + across, y - 0.03, z + out), V(x + across * 0.7, y - down * 0.55, z + out * 0.8),
      V(x + across * 1.2, y - down, z + 0.012),
      V(x + across * 1.2, y - down, z - 0.012), V(x + across * 0.7, y - down * 0.55, z - out * 0.8), V(x + across, y - 0.03, z - out), V(x + across, y + 0.021, z)];
    bent(node, loop, 0.0105, dye, 22, 5);
  }
  fine(add(node, shapes.torus(0.034, 0.005, 5, 14).rotateX(Math.PI / 2), mats.canvas, x, y - long * 0.6, z));
}

/** Two rails of dyed wool between carved ends, along x; its spare balls in a tray under them. */
export function woolRack(node: Node, mats: CastleMats): void {
  const [half, high] = [0.72, 1.12];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) turned(node, 'leg', 0.028, high - 0.06, side * half, 0.03, end * 0.13, mats.planks, 10);
    board(node, 0.07, 0.04, 0.42, side * half, 0, 0, mats.timber, { ease: 0.01 });
    board(node, 0.055, 0.07, 0.36, side * half, high - 0.05, 0, mats.timber, { ease: 0.012 });
    for (const end of [-1, 1]) turned(node, 'finial', 0.026, 0.08, side * half, high + 0.02, end * 0.13, mats.gold, 9);
    board(node, 0.04, 0.05, 0.24, side * half, 0.2, 0, mats.timber);
  }
  for (const end of [-1, 1]) pole(node, V(-half, high - 0.018, end * 0.13), V(half, high - 0.018, end * 0.13), 0.0145, mats.planks, 9);
  board(node, half * 2, 0.022, 0.3, 0, 0.235, 0, mats.planks);
  for (const end of [-1, 1]) board(node, half * 2 - 0.05, 0.05, 0.016, 0, 0.257, end * 0.142, mats.timber, { ease: 0.004 });
  const dyes = [mats.madder, mats.straw, mats.velvet, mats.paintGreen, mats.canvas, mats.crimson, mats.blue, mats.ochre];
  for (const end of [-1, 1]) {
    for (let k = 0; k < 8; k++) hank(node, mats, (k - 3.5) * 0.165, high - 0.018, end * 0.13, 0.46 + ((k * 5 + (end > 0 ? 1 : 0)) % 4) * 0.035,
      dyes[(k * 3 + (end > 0 ? 0 : 5)) % dyes.length]);
  }
  for (let k = 0; k < 9; k++) {
    const r = 0.052 + ((k * 5) % 3) * 0.006;
    const ball = framed(node, (k - 4) * 0.142, 0.257 + r, ((k * 7) % 3 - 1) * 0.045, k);
    add(ball, shapes.sphere(r, 14, 10), dyes[(k * 3) % dyes.length]);
    for (let turn = 0; turn < 3; turn++) fine(add(ball, shapes.torus(r * 0.99, 0.0035, 4, 18).rotateX(turn * 1.05).rotateY(turn * 0.7), dyes[(k * 3) % dyes.length]));
  }
}

/** A yarn swift: arms crossed about a turned post on a carved foot, a hank stretched round them, its end to a ball below. */
export function swift(node: Node, mats: CastleMats): void {
  for (let k = 0; k < 3; k++) {
    const turn = (TAU * k) / 3;
    raked(node, 'post', 0.02, V(Math.sin(turn) * 0.25, 0, Math.cos(turn) * 0.25), V(Math.sin(turn) * 0.025, 0.3, Math.cos(turn) * 0.025), mats.planks, 9);
  }
  vessel(node, [[0, 0.26], [0.05, 0.27], [0.056, 0.3], [0.04, 0.33], [0, 0.34]], 0, 0, 0, mats.timber, 14);
  turned(node, 'post', 0.024, 0.62, 0, 0.33, 0, mats.timber, 11);
  turned(node, 'finial', 0.032, 0.1, 0, 0.95, 0, mats.gold, 10);
  const [arms, low, high, r] = [8, 0.62, 0.86, 0.27];
  for (let k = 0; k < arms; k++) {
    const [a, b] = [(TAU * k) / arms, (TAU * (k + 1)) / arms];
    const at = (turn: number, y: number, out: number): Vec3 => V(Math.sin(turn) * out, y, Math.cos(turn) * out);
    for (const [y, other] of [[low, high], [high, low]]) fine(pole(node, at(a, y, 0.028), at((a + b) / 2, (y + other) / 2, r), 0.0062, mats.planks, 5));
    fine(pole(node, at((a + b) / 2, low + 0.03, r), at((a + b) / 2, high - 0.03, r), 0.0085, mats.timber, 6));
  }
  for (let k = 0; k < 7; k++) {
    const strand: Vec3[] = Array.from({ length: arms + 1 }, (_, one) => {
      const turn = (TAU * (one + 0.5)) / arms;
      return V(Math.sin(turn) * (r + 0.012), 0.705 + k * 0.0125 + ((one * 3 + k) % 3) * 0.003, Math.cos(turn) * (r + 0.012));
    });
    fine(add(node, shapes.tube(new shapes.CatmullRom3(strand, false, 'catmullrom', 0.1), 40, 0.0062, 4), mats.ochre));
  }
  bent(node, [V(0.2, 0.71, 0.2), V(0.28, 0.4, 0.27), V(0.3, 0.09, 0.3)], 0.0024, mats.ochre, 12, 4);
  basket(node, mats, 0.34, 0, 0.34, mats.ochre, 0.62);
}

/** A hanging in its frame, sat at from +z: the frame slung between two carved ends and leant back, the cloth laced into it,
 *  the hills of the valley worked across half of it and drawn on the rest, a needle left in it. */
export function broideryFrame(node: Node, mats: CastleMats): void {
  const [half, high] = [0.68, 0.82];
  for (const side of [-1, 1]) {
    board(node, 0.07, 0.045, 0.62, side * half, 0.025, 0, mats.timber, { ease: 0.012 });
    for (const end of [-1, 1]) turned(node, 'bun', 0.034, 0.028, side * half, 0, end * 0.25, mats.gold, 9);
    turned(node, 'post', 0.032, high + 0.1, side * half, 0.07, 0, mats.timber, 11);
    turned(node, 'finial', 0.034, 0.1, side * half, high + 0.17, 0, mats.gold, 10);
    raked(node, 'post', 0.016, V(side * half, 0.07, 0.24), V(side * half, 0.42, 0.02), mats.planks, 8);
  }
  board(node, half * 2 - 0.04, 0.07, 0.03, 0, 0.2, 0, mats.timber);
  for (const turn of [0, Math.PI]) frieze(node, mats, 'vine', half * 2 - 0.12, 0.05, 0, 0.235, turn ? -0.0153 : 0.0153, { turn });
  const slung = framed(node, 0, high, 0);
  slung.rotation.x = -0.52;
  const [wide, tall] = [1.16, 0.74];
  for (const up of [-1, 1]) {
    fine(pole(slung, V(-half + 0.03, (up * tall) / 2, 0), V(half - 0.03, (up * tall) / 2, 0), 0.021, mats.planks, 10));
    for (const side of [-1, 1]) turned(slung, 'knob', 0.026, 0.05, side * (half - 0.05), (up * tall) / 2 - 0.025, 0, mats.timber, 9);
  }
  for (const side of [-1, 1]) board(slung, 0.034, tall + 0.09, 0.018, side * (wide / 2 + 0.035), -tall / 2 - 0.045, 0, mats.planks, { ease: 0.005 });
  // (the picture is the hills', as far as it's worked: a ragged edge to it)
  const { u0, u1, v0, v1 } = patchIn(HANGING_SHEET, WORKED.hills);
  const [clothWide, clothTall] = [wide - 0.05, tall - 0.05];
  const drawn = (clothTall * 0.94 * WORKED.hills[2]) / WORKED.hills[3];
  for (const face of [1, -1]) {
    const bare = new Laid();
    const out = V(0, 0, face);
    const at = (laid: Laid, x: number, y: number, z: number, u: number, v: number): number => laid.corner(V(x, y, z * face), out, u, v);
    const { u0: near, u1: far, v0: foot, v1: head } = PLAIN_LINEN;
    bare.quad(at(bare, -clothWide / 2, -clothTall / 2, 0.001, near, foot), at(bare, clothWide / 2, -clothTall / 2, 0.001, far, foot),
      at(bare, clothWide / 2, clothTall / 2, 0.001, far, head),
      at(bare, -clothWide / 2, clothTall / 2, 0.001, near, head), out);
    fine(add(slung, bare.geometry(), mats.woollen));
    const worked = new Laid();
    const steps = 24;
    const left = -drawn / 2;
    const edge = (k: number): number => 0.6 + 0.07 * Math.sin(k * 0.55 + 1) + 0.012 * ((k * 7) % 5 - 2);
    const row = (k: number): [number, number] => {
      const [share, y] = [k / steps, (k / steps - 0.5) * clothTall * 0.94];
      const v = v0 + (v1 - v0) * share;
      const to = edge(k);
      return [at(worked, left, y, 0.0032, u0, v), at(worked, left + drawn * to, y, 0.0032, u0 + (u1 - u0) * to, v)];
    };
    let before = row(0);
    for (let k = 1; k <= steps; k++) {
      const next = row(k);
      worked.quad(before[0], before[1], next[1], next[0], out);
      before = next;
    }
    fine(add(slung, worked.geometry(), mats.hanging));
  }
  // (what's drawn on the linen and not yet worked: the hills go on, a tower, a line of trees)
  const line = (points: readonly (readonly [number, number])[]): void => void fine(bent(slung, points.map(([x, y]) => V(x, y, 0.0026)), 0.0016,
    mats.stoneShade, points.length * 5, 4));
  const tower = (x: number, y: number, wide: number, high: number): void => {
    line([[x, y], [x, y + high * 0.5], [x, y + high]]);
    line([[x + wide, y], [x + wide, y + high * 0.5], [x + wide, y + high]]);
    line([[x - 0.008, y + high], [x + wide * 0.5, y + high + 0.003], [x + wide + 0.008, y + high]]);
  };
  line([[0.2, -0.02], [0.3, 0.05], [0.4, 0.03], [0.51, 0.09]]);
  line([[0.2, -0.13], [0.33, -0.09], [0.42, -0.12], [0.51, -0.06]]);
  line([[0.19, -0.24], [0.3, -0.21], [0.42, -0.23], [0.51, -0.18]]);
  tower(0.27, 0.035, 0.045, 0.13);
  tower(0.33, 0.045, 0.06, 0.08);
  for (const x of [0.24, 0.3, 0.37, 0.44, 0.49]) line([[x - 0.016, -0.2], [x, -0.12], [x + 0.016, -0.2]]);
  // --- its lacing, the needle and its thread ---
  for (let k = 0; k < 13; k++) {
    for (const side of [-1, 1]) {
      const y = (k / 12 - 0.5) * (clothTall - 0.04);
      fine(pole(slung, V(side * (clothWide / 2 - 0.006), y, 0.004), V(side * (wide / 2 + 0.034), y + 0.025, 0.011), 0.0026, mats.sack, 4));
    }
  }
  fine(pole(slung, V(0.05, 0.05, 0.004), V(0.085, 0.075, 0.03), 0.0018, mats.steel, 5));
  fine(bent(slung, [V(0.085, 0.075, 0.03), V(0.13, 0.0, 0.05), V(0.09, -0.1, 0.024), V(0.13, -0.17, 0.01)], 0.0016, mats.madder, 16, 4));
}

/** The harper's stand: a carved desk on a turned post with three feet, a sheet of music on it. */
export function musicStand(node: Node, mats: CastleMats): void {
  for (let k = 0; k < 3; k++) {
    const turn = (TAU * k) / 3 + 0.5;
    fine(bent(node, [V(Math.sin(turn) * 0.25, 0.015, Math.cos(turn) * 0.25), V(Math.sin(turn) * 0.16, 0.05, Math.cos(turn) * 0.16),
      V(Math.sin(turn) * 0.05, 0.19, Math.cos(turn) * 0.05), V(0, 0.22, 0)], 0.017, mats.timber, 12, 7));
    turned(node, 'bun', 0.026, 0.024, Math.sin(turn) * 0.25, 0, Math.cos(turn) * 0.25, mats.gold, 9);
  }
  turned(node, 'post', 0.027, 0.84, 0, 0.2, 0, mats.timber, 12);
  const top = framed(node, 0, 1.1, 0);
  top.rotation.x = 1.0;
  // (its board lies back, a ledge at its foot)
  board(top, 0.52, 0.018, 0.4, 0, -0.018, 0, mats.planks, { ease: 0.006 });
  board(top, 0.54, 0.05, 0.026, 0, -0.021, 0.2, mats.timber, { ease: 0.006 });
  crest(framed(top, 0, -0.018, -0.2), 0.42, 0.09, 0.018, 0, 0, 0, mats.timber);
  for (const side of [-1, 1]) sheetOf(top, mats, 'music', 0.2, 0.29, side * 0.106, 0.0015, 0.018, side * -0.03);
}

/** A finch's cage hung from its own stand: a gilt dome of wires, a floor of turned wood, the bird on its perch. */
export function finchCage(node: Node, mats: CastleMats): void {
  vessel(node, [[0, 0], [0.2, 0], [0.205, 0.022], [0.17, 0.034], [0.07, 0.05], [0.04, 0.09], [0, 0.09]], 0, 0, 0, mats.timber, 24);
  turned(node, 'post', 0.027, 1.0, 0, 0.08, 0, mats.timber, 12);
  const floor = 1.1;
  vessel(node, [[0, -0.03], [0.05, -0.03], [0.19, 0], [0.2, 0.008], [0.2, 0.042], [0.19, 0.046], [0, 0.03]], 0, floor, 0, mats.timber, 26);
  const [r, straight, dome] = [0.18, 0.25, 0.17];
  const wires = 20;
  for (let k = 0; k < wires; k++) {
    const turn = (TAU * k) / wires;
    const [s, c] = [Math.sin(turn), Math.cos(turn)];
    const up = [V(s * r, floor + 0.04, c * r), V(s * r, floor + straight * 0.6, c * r), V(s * r, floor + straight, c * r),
      V(s * r * 0.86, floor + straight + dome * 0.55, c * r * 0.86),
      V(s * r * 0.45, floor + straight + dome * 0.9, c * r * 0.45), V(s * 0.012, floor + straight + dome, c * 0.012)];
    fine(add(node, shapes.tube(new shapes.CatmullRom3(up), 12, 0.0026, 4), mats.gold));
  }
  for (const y of [0.14, straight]) fine(add(node, shapes.torus(r, 0.0045, 5, 40).rotateX(Math.PI / 2), mats.gold, 0, floor + y, 0));
  turned(node, 'finial', 0.028, 0.09, 0, floor + straight + dome - 0.01, 0, mats.gold, 10);
  boss(node, mats, 'star', 0.028, 0, floor + straight, r + 0.005);
  pole(node, V(-r + 0.004, floor + 0.17, 0), V(r - 0.004, floor + 0.17, 0), 0.0055, mats.planks, 7);
  // --- the finch: rose at the breast, a barred wing, a stout bill ---
  const bird = framed(node, 0.03, floor + 0.207, 0, 0.7);
  const body = fine(add(bird, shapes.sphere(1, 16, 12).scale(0.026, 0.029, 0.041), mats.madder));
  body.rotation.x = -0.45;
  fine(add(bird, shapes.sphere(0.0195, 14, 10), mats.velvet, 0, 0.032, 0.026));
  fine(add(bird, shapes.cone(0.0075, 0.018, 8).rotateX(Math.PI / 2), mats.sack, 0, 0.03, 0.05));
  for (const side of [-1, 1]) {
    const wing = fine(add(bird, shapes.sphere(1, 12, 8).scale(0.0075, 0.019, 0.037), mats.stoneShade, side * 0.0235, 0.004, -0.012));
    wing.rotation.x = -0.55;
    fine(add(bird, shapes.sphere(0.0028, 6, 5), mats.dark, side * 0.0165, 0.036, 0.0365));
    fine(pole(bird, V(side * 0.009, -0.037, 0.006), V(side * 0.009, -0.022, 0.004), 0.002, mats.dark, 4));
  }
  const tail = fine(board(bird, 0.019, 0.004, 0.05, 0, 0, 0, mats.stoneShade, { ease: 0.001 }));
  tail.position.set(0, -0.024, -0.05);
  tail.rotation.x = -0.6;
  vessel(node, [[0, 0], [0.022, 0], [0.028, 0.02], [0.025, 0.02], [0, 0.008]], -0.09, floor + 0.034, 0.05, mats.clay, 12);
}
