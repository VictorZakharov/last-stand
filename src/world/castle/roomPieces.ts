// The pieces that make the keep's rooms lived in, one of each: the Marshal's folding screen, the spinning wheel in the
// solar, the kitchen's chopping block, the garrison's drum. Each stands on y = 0, its front to +z.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { bookPile } from './bound';
import { pleatedPanel } from './drapery';
import { table } from './furniture';
import { board, boss, crest, fine, framed, frieze, raked, relief, stud, turned, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { bent, candle, jug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A folding screen of three leaves, each framed in walnut, pleated velvet over traceried panels, hinged in brass. */
export function foldingScreen(node: Node, mats: CastleMats, cloth: Paint): void {
  const [wide, high] = [0.62, 1.72];
  // (each leaf from the last one's edge, folded the other way)
  let [x, z] = [-0.86, 0.12];
  for (let k = 0; k < 3; k++) {
    const turn = k % 2 ? -0.42 : 0.42;
    const leaf = framed(node, x + (Math.cos(turn) * wide) / 2, 0, z - (Math.sin(turn) * wide) / 2, turn);
    for (const side of [-1, 1]) {
      board(leaf, 0.05, high, 0.034, side * (wide / 2 - 0.026), 0.04, 0, mats.timber);
      turned(leaf, 'knob', 0.026, 0.05, side * (wide / 2 - 0.026), high + 0.04, 0, mats.gold, 9);
      turned(leaf, 'knob', 0.028, 0.044, side * (wide / 2 - 0.026), 0, 0, mats.timber, 9);
    }
    for (const y of [0.12, 0.66, high - 0.06]) board(leaf, wide - 0.1, 0.06, 0.03, 0, y, 0, mats.timber);
    board(leaf, wide - 0.1, 0.48, 0.012, 0, 0.18, 0, mats.timber);
    board(leaf, wide - 0.1, high - 0.78, 0.012, 0, 0.72, 0, mats.timber);
    for (const face of [1, -1]) {
      const out = face > 0 ? 0 : Math.PI;
      relief(leaf, mats, 'tracery', wide - 0.12, 0.46, 0, 0.42, face * 0.0078, { turn: out });
      // (pleated behind a gilt fillet: quilted, its two dark panels had nothing on them)
      pleatedPanel(leaf, mats, cloth, wide - 0.13, high - 0.82, 0, 0.74, face * 0.0125, out);
      for (const y of [0.735, high - 0.085]) fine(board(leaf, wide - 0.13, 0.012, 0.006, 0, y, face * 0.017, mats.gold, { ease: 0.002 }));
      boss(leaf, mats, 'star', 0.075, 0, 0.72 + (high - 0.78) / 2, face * 0.0185, { turn: out });
    }
    crest(leaf, wide - 0.1, 0.13, 0.026, 0, high + 0.0, 0, mats.timber);
    boss(leaf, mats, 'rosette', 0.036, 0, high + 0.045, 0.0145);
    if (k) for (const y of [0.3, 0.9, 1.5]) fine(add(leaf, shapes.cylinder(0.011, 0.011, 0.07, 8), mats.gold, -wide / 2, y, 0));
    x += Math.cos(turn) * wide;
    z -= Math.sin(turn) * wide;
  }
}

/** A spinning wheel: its great spoked wheel on two posts over a raked bench, the flyer and its bobbin, the distaff
 *  dressed with wool, a treadle under it. */
export function spinningWheel(node: Node, mats: CastleMats): void {
  const hub = V(-0.24, 0.72, 0);
  const slope = framed(node, 0, 0.44, 0);
  slope.rotation.z = 0.16;
  board(slope, 0.92, 0.05, 0.19, 0, -0.025, 0, mats.timber);
  frieze(slope, mats, 'braid', 0.86, 0.04, 0, 0, 0.0958);
  for (const [x, spread] of [[-0.32, -0.42], [0.36, 0.44]] as const) {
    for (const side of [-1, 1]) raked(node, 'post', 0.026, V(spread, 0, side * 0.2), V(x, 0.42 + x * 0.16, side * 0.06), mats.planks);
  }
  // --- the wheel, its rim grooved for the band ---
  const [rim, wide] = [0.4, 0.045];
  const grooved = [[rim - 0.05, -wide / 2], [rim - 0.008, -wide / 2], [rim, -0.012], [rim - 0.012, 0], [rim, 0.012], [rim - 0.008, wide / 2], [rim - 0.05, wide / 2],
    [rim - 0.05, -wide / 2]] as const;
  vessel(node, grooved, hub.x, hub.y, 0, mats.timber, 36).rotation.x = Math.PI / 2;
  const nave = vessel(node, [[0, -0.07], [0.03, -0.07], [0.05, -0.035], [0.05, 0.035], [0.03, 0.07], [0, 0.07]], hub.x, hub.y, 0, mats.timber, 14);
  nave.rotation.x = Math.PI / 2;
  for (let k = 0; k < 10; k++) {
    const angle = (TAU * k) / 10;
    const way = V(Math.cos(angle), Math.sin(angle), 0);
    raked(node, 'short', 0.015, hub.clone().addScaledVector(way, 0.045), hub.clone().addScaledVector(way, rim - 0.045), mats.planks, 7);
  }
  for (const side of [-1, 1]) turned(node, 'post', 0.022, 0.42, hub.x, 0.36, side * 0.1, mats.timber, 9);
  pole(node, V(hub.x, hub.y, -0.13), V(hub.x, hub.y, 0.13), 0.011, mats.iron, 7);
  // --- the band, over the rim and round the flyer's whorl ---
  const whorl = V(0.32, 0.86, 0);
  for (const side of [-1, 1]) pole(node, V(hub.x + 0.03, hub.y + side * (rim - 0.008), 0), V(whorl.x, whorl.y + side * 0.03, 0), 0.0035, mats.canvas, 5);
  for (const side of [-1, 1]) turned(node, 'post', 0.018, 0.4, whorl.x, 0.5, side * 0.11, mats.timber, 8);
  const bobbin = vessel(node, [[0.032, -0.07], [0.034, -0.062], [0.014, -0.058], [0.027, -0.03], [0.027, 0.03], [0.014, 0.058], [0.034, 0.062],
    [0.032, 0.07]], whorl.x, whorl.y, 0,
    mats.canvas, 12);
  bobbin.rotation.x = Math.PI / 2;
  bent(node, [V(whorl.x, whorl.y, 0.085), V(whorl.x, whorl.y + 0.055, 0.07), V(whorl.x, whorl.y + 0.06, -0.05)], 0.006, mats.planks, 8, 5);
  pole(node, V(whorl.x, whorl.y, -0.12), V(whorl.x, whorl.y, 0.15), 0.006, mats.iron, 6);
  // --- the distaff and its wool, a thread down to the bobbin ---
  turned(node, 'post', 0.017, 0.78, 0.44, 0.48, 0.05, mats.timber, 8);
  const wool = vessel(node, [[0.01, 0], [0.05, 0.03], [0.066, 0.11], [0.05, 0.22], [0.015, 0.3], [0, 0.31]], 0.44, 1.0, 0.05, mats.canvas, 12);
  wool.rotation.y = 0.4;
  for (const y of [1.06, 1.14]) fine(add(node, shapes.torus(0.062, 0.006, 5, 14).rotateX(Math.PI / 2), mats.madder, 0.44, y, 0.05));
  pole(node, V(0.4, 1.02, 0.05), V(whorl.x, whorl.y, 0.15), 0.0025, mats.canvas, 4);
  // --- the treadle ---
  board(node, 0.36, 0.018, 0.15, 0.04, 0.06, 0.05, mats.planks).rotation.z = 0.1;
  pole(node, V(-0.13, 0.07, 0.1), V(hub.x, hub.y - 0.06, 0.135), 0.006, mats.iron, 5);
}

/** The kitchen's chopping block: a length of an oak on three stout legs, its top scored, hooped, a cleaver left in it. */
export function choppingBlock(node: Node, mats: CastleMats): void {
  const rng = mulberry(17);
  vessel(node, [[0, 0.44], [0.29, 0.44], [0.315, 0.47], [0.31, 0.66], [0.305, 0.76], [0.29, 0.78], [0, 0.775]], 0, 0, 0, mats.planks, 22);
  for (const y of [0.52, 0.7]) {
    add(node, shapes.cylinder(0.318, 0.318, 0.035, 22, 1, true), mats.iron, 0, y, 0);
    for (let k = 0; k < 8; k++) {
      const angle = (TAU * k) / 8;
      const held = framed(node, Math.sin(angle) * 0.317, y, Math.cos(angle) * 0.317, angle);
      stud(held, 0, 0, 0, 0.009, mats.iron);
    }
  }
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + 0.4;
    raked(node, 'leg', 0.055, V(Math.sin(angle) * 0.32, 0, Math.cos(angle) * 0.32), V(Math.sin(angle) * 0.2, 0.46, Math.cos(angle) * 0.2), mats.timber, 9);
  }
  // (years of the cleaver, across its top)
  for (let k = 0; k < 9; k++) {
    const scored = framed(node, (rng() - 0.5) * 0.3, 0.7786, (rng() - 0.5) * 0.3, rng() * 3);
    fine(board(scored, 0.13 + rng() * 0.09, 0.0016, 0.004, 0, 0, 0, mats.dark, { ease: 0 }));
  }
  const cleaver = framed(node, 0.05, 0.76, -0.04, 0.5);
  cleaver.rotation.z = -0.12;
  board(cleaver, 0.21, 0.105, 0.006, 0, 0, 0, mats.steel, { ease: 0.002 });
  board(cleaver, 0.06, 0.03, 0.007, 0.13, 0.07, 0, mats.steel, { ease: 0.002 });
  const grip = turned(cleaver, 'short', 0.017, 0.15, 0.15, 0.085, 0, mats.timber, 9);
  grip.rotation.z = -Math.PI / 2;
}

/** The garrison's drum on its stand: its shell painted, its two skins laced, a pair of sticks across it. */
export function warDrum(node: Node, mats: CastleMats): void {
  const [r, foot, high] = [0.34, 0.3, 0.52];
  for (const turn of [0.5, 0.5 + Math.PI / 2]) {
    const [x, z] = [Math.cos(turn) * 0.33, Math.sin(turn) * 0.33];
    pole(node, V(-x, 0, -z), V(x * 0.86, foot + 0.16, z * 0.86), 0.022, mats.timber, 8);
    pole(node, V(x, 0, z), V(-x * 0.86, foot + 0.16, -z * 0.86), 0.022, mats.timber, 8);
  }
  add(node, shapes.cylinder(r, r, high, 28, 1, true), mats.blue, 0, foot + high / 2, 0);
  for (const y of [foot + 0.03, foot + high - 0.03]) {
    add(node, shapes.cylinder(r + 0.018, r + 0.018, 0.055, 28, 1, true), mats.timber, 0, y, 0);
    for (const end of [-1, 1]) fine(add(node, shapes.torus(r + 0.012, 0.008, 5, 28).rotateX(Math.PI / 2), mats.gold, 0, y + end * 0.027, 0));
  }
  const skin = shapes.sphere(r + 0.008, 28, 4, 0, TAU, 0, Math.PI / 2);
  skin.scale(1, 0.05, 1);
  add(node, skin, mats.canvas, 0, foot + high, 0);
  // (its lacing, hoop to hoop and back)
  const laces = 14;
  for (let k = 0; k < laces; k++) {
    const [from, to] = [(TAU * k) / laces, (TAU * (k + 0.5)) / laces];
    const out = r + 0.014;
    for (const [a, b] of [[from, to], [from + TAU / laces, to]]) {
      fine(pole(node, V(Math.sin(a) * out, foot + high - 0.05, Math.cos(a) * out), V(Math.sin(b) * out, foot + 0.05, Math.cos(b) * out), 0.0055, mats.sack, 5));
    }
  }
  for (const side of [-1, 1]) {
    const front = side > 0 ? 0 : Math.PI;
    const held = framed(node, Math.sin(front) * r, foot + high / 2, Math.cos(front) * (r + 0.004), front);
    boss(held, mats, 'star', 0.09, 0, 0, 0.012);
  }
  for (const [x, turn] of [[-0.06, 0.35], [0.07, -0.25]]) {
    const stick = framed(node, x, foot + high + 0.03, 0, turn);
    pole(stick, V(0, 0, -0.2), V(0, 0.006, 0.17), 0.009, mats.planks, 7);
    add(stick, shapes.sphere(0.022, 9, 6), mats.leather, 0, 0.006, 0.18);
  }
}

/** a cup stood on its rim, and a candle's saucer: rings, out and up (m) */
const TURNED_DOWN = [[0.041, 0], [0.043, 0.004], [0.04, 0.03], [0.034, 0.062], [0.012, 0.078], [0.011, 0.094], [0.031, 0.102], [0.032, 0.107], [0, 0.107]] as const;
const SAUCER = [[0, 0], [0.05, 0], [0.058, 0.012], [0.055, 0.013], [0.047, 0.005], [0, 0.005]] as const;
/** the nine's candles on their table: where each stands and how much of it is left (m), the lit one first */
const NINE = [[0.02, 0.01, 0.15], [-0.13, 0.08, 0.17], [0.16, 0.09, 0.09], [-0.27, -0.03, 0.12], [0.29, -0.06, 0.16], [-0.06, -0.12, 0.06], [0.13, -0.11, 0.13],
  [-0.41, 0.07, 0.15], [0.44, 0.05, 0.045]] as const;

/** The riders' table in the long room, as they left it: nine cups turned down, nine candles, and one of them kept lit. */
export function ridersTable(node: Node, mats: CastleMats): void {
  table(node, mats, 3.4, 0.8);
  // (a cup turned down where each sat, five on one side and four on the other)
  for (let one = 0; one < 9; one++) {
    const [side, place] = one < 5 ? [-1, (one - 2) * 0.66] : [1, (one - 6.5) * 0.74];
    const cup = framed(node, place + ((one * 5) % 4 - 1.5) * 0.03, 0.78, side * (0.25 + ((one * 3) % 4) * 0.012));
    vessel(cup, TURNED_DOWN, 0, 0, 0, mats.pewter, 16);
  }
  // (their candles drawn together about the one that's lit, each burnt as far as he sat up)
  NINE.forEach(([x, z, high], one) => {
    vessel(node, SAUCER, x, 0.78, z, mats.iron, 14);
    if (one) {
      vessel(node, [[0.016, 0], [0.0175, 0.008], [0.0155, 0.02], [0.0155, high - 0.004], [0.012, high], [0, high - 0.004]], x, 0.786, z, mats.wax, 9);
      fine(pole(node, V(x, 0.782 + high, z), V(x + 0.003, 0.794 + high, z + 0.002), 0.0016, mats.dark, 4));
    } else candle(node, mats, x, 0.786, z, high);
  });
  jug(node, -0.98, 0.78, 0.02, mats.clay, 2.2, 1);
  // (what they were at when they were called: a hand of cards, left face down)
  for (let k = 0; k < 7; k++) {
    fine(board(framed(node, 0.86 + (k % 4) * 0.045, 0.78 + k * 0.0011, -0.02 + ((k * 5) % 3) * 0.05, k * 1.3), 0.058, 0.001, 0.088, 0, 0, 0,
      k % 3 ? mats.madder : mats.page, { ease: 0 }));
  }
  bookPile(node, mats, 1.36, 0.78, 0.04, 2, 12);
}
