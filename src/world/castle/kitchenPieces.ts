// The kitchen's working furniture: the bench the bread's made on and the boards like it, the pot over its hearth, what
// hangs from its joists, the two great tuns and the churn (keepRooms.ts and dressing.ts stand them).
import { Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { keepApart } from '../rooms';
import { newOutline, sawnOut } from './eased';
import { apple, cabbage, ham, herbs, loaf, onions } from './food';
import { board, fine, framed, frieze, pull, stud, turned } from './joinery';
import { add, drum, pole } from './kit';
import type { CastleMats } from './mats';
import { boardedHead } from './stores';
import { basket, bent, BOWL, chain, jug, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** Two iron hooks screwed under the front lip, clear of both grips on the roller. */
export function rollerHooks(table: Node, mats: CastleMats, at: Vec3): void {
  for (const side of [-1, 1]) {
    const x = at.x + side * 0.108;
    const mount = framed(table, x, at.y, at.z);
    board(mount, 0.047, 0.014, 0.09, 0, 0.081, 0.121, mats.iron);
    bent(mount, [V(0, 0.078, 0.12), V(0, 0.055, 0.064), V(0, -0.026, 0.048),
      V(0, -0.051, 0), V(0, -0.032, -0.044), V(0, -0.009, -0.055)], 0.009, mats.iron, 14, 7);
    add(mount, shapes.sphere(0.011, 7, 4), mats.copper, 0, -0.009, -0.055);
  }
}

/** A working bench: a thick top of five planks clamped at its ends, drawers under it (to +z), turned legs and a slatted shelf. */
export function workbench(node: Node, mats: CastleMats, wide: number, deep: number, high: number, drawers = 3): void {
  const each = (deep - 0.02) / 5;
  for (let k = 0; k < 5; k++) board(node, wide - 0.2, 0.085, each - 0.004, 0, high - 0.085, (k - 2) * each, k % 2 ? mats.timber : mats.planks);
  for (const side of [-1, 1]) {
    board(node, 0.095, 0.088, deep, side * (wide / 2 - 0.05), high - 0.0875, 0, mats.timber);
    for (let k = 0; k < 5; k++) stud(node, side * (wide / 2 - 0.05), high - 0.045, deep / 2 - 0.0005, 0.01, mats.iron);
    const [x, long] = [side * (wide / 2 - 0.14), deep - 0.16];
    for (const end of [-1, 1]) {
      const z = (end * long) / 2;
      board(node, 0.1, 0.2, 0.1, x, high - 0.285, z, mats.timber);
      turned(node, 'leg', 0.056, high - 0.285 - 0.24, x, 0.24, z, mats.timber, 11);
      board(node, 0.095, 0.24, 0.095, x, 0, z, mats.timber);
    }
    board(node, 0.03, 0.15, long - 0.08, x, high - 0.235, 0, mats.timber);
    board(node, 0.04, 0.06, long - 0.08, x, 0.12, 0, mats.timber);
  }
  for (const side of [-1, 1]) board(node, wide - 0.36, 0.15, 0.03, 0, high - 0.235, side * (deep / 2 - 0.1), mats.timber);
  for (let k = 0; k < drawers; k++) {
    const share = (wide - 0.42) / drawers;
    const x = (k - (drawers - 1) / 2) * share;
    fine(board(node, share - 0.05, 0.115, 0.02, x, high - 0.217, deep / 2 - 0.077, mats.planks));
    pull(node, mats, x, high - 0.145, deep / 2 - 0.067, 0.022);
  }
  const slats = Math.max(3, Math.round(deep / 0.17));
  for (let k = 0; k < slats; k++) board(node, wide - 0.22, 0.024, 0.1, 0, 0.18, (k - (slats - 1) / 2) * ((deep - 0.2) / slats), mats.planks);
}

/** What lies on the baking table round the cook's dough, its top at y, and on the shelf under it. */
export function bakingThings(node: Node, mats: CastleMats, y: number, breadAlone = false): void {
  for (let k = 0; k < 5; k++) loaf(node, mats, -1.0 + k * 0.28, y, 0.28, Math.PI / 2 + ((k * 3) % 4 - 1.5) * 0.12, 0.95);
  vessel(node, BOWL.map(([r, up]) => [r * 1.15, up * 1.25] as const), 0.84, y, -0.14, mats.glazed, 22);
  if (breadAlone) fine(add(node, shapes.sphere(0.13, 14, 6, 0, TAU, 0, Math.PI / 2), mats.canvas, 0.84, y + 0.06, -0.14)).scale.y = 0.6;
  else for (let k = 0; k < 6; k++) apple(node, mats, 0.84 + Math.cos(k * 2.4) * (k ? 0.085 : 0), y + (k ? 0.052 : 0.1),
    -0.14 + Math.sin(k * 2.4) * (k ? 0.085 : 0), k % 2 ? mats.red : mats.leaf, 0.045);
  // Flour sieve with a pegged rim and tensioned wires. Leave the space over
  // the flour clear for the baker's moving pin.
  const sieve = breadAlone ? framed(node, 0.464, y, -0.146, 0.27) : framed(node, 0.397, y, -0.333, 0.27);
  vessel(sieve, [[0.134, 0], [0.14, 0], [0.143, 0.07], [0.14, 0.078], [0.133, 0.078], [0.134, 0]],
    0, 0, 0, mats.planks, 20);
  for (const dy of [0.012, 0.062]) fine(add(sieve, shapes.torus(0.142, 0.004, 4, 20).rotateX(Math.PI / 2), mats.copper, 0, dy, 0));
  for (let i = -6; i <= 6; i++) {
    const d = i * 0.02, end = Math.sqrt(0.135 ** 2 - d * d);
    fine(pole(sieve, V(d, 0.018, -end), V(d, 0.018, end), 0.0016, mats.lead, 4));
    fine(pole(sieve, V(-end, 0.021, d), V(end, 0.021, d), 0.0016, mats.lead, 4));
  }
  const mound = fine(add(sieve, shapes.sphere(0.082, 10, 5), mats.canvas, -0.028, 0.027, 0.019));
  mound.scale.set(1, 0.24, 0.78);
  if (!breadAlone) {
    mound.position.set(-0.04, 0.027, -0.043);
    mound.name = 'sieved flour';
    keepApart(mound);
  }
  board(node, 0.13, 0.003, 0.09, -0.4, y, -0.32, mats.steel, { ease: 0 }).rotation.y = 0.4;
  fine(board(node, 0.135, 0.022, 0.022, -0.42, y, -0.365, mats.timber)).rotation.y = 0.4;
  vessel(node, [[0, 0], [0.11, 0], [0.125, 0.04], [0.125, 0.16], [0.135, 0.17], [0.12, 0.17], [0.11, 0.12], [0, 0.125]], -0.98, y, -0.27, mats.clay, 16);
  const flour = framed(node, -0.98, y + 0.13, -0.27);
  fine(add(flour, shapes.sphere(0.107, 13, 6), mats.canvas)).scale.y = 0.32;
  const scoop = framed(flour, -0.018, 0.027, 0, -0.34);
  scoop.rotation.x = -0.62;
  vessel(scoop, [[0, 0], [0.024, 0.004], [0.043, 0.03], [0.039, 0.03], [0.021, 0.009], [0, 0.005]],
    0, 0, 0, mats.planks, 11);
  fine(pole(scoop, V(0, 0.023, 0.028), V(0, 0.029, 0.228), 0.01, mats.timber));
  fine(add(scoop, shapes.torus(0.015, 0.004, 4, 9).rotateX(Math.PI / 2), mats.timber, 0, 0.029, 0.237));
  jug(node, -0.68, y, -0.32, mats.clay, 0.8);
  fine(add(node, shapes.circle(0.264, 22).rotateX(-Math.PI / 2), mats.canvas, 0.02, y + 0.002, -0.245));
  basket(node, mats, -0.75, 0.205, 0.0, mats.bread, 0.95);
  if (breadAlone) basket(node, mats, 0.02, 0.205, 0.02, mats.crumb, 0.95);
  else for (const [x, z, r] of [[0.0, -0.1, 0.1], [0.2, 0.1, 0.085], [-0.18, 0.16, 0.09]]) cabbage(node, mats, x, 0.205, z, r);
  vessel(node, [[0, 0], [0.2, 0], [0.23, 0.05], [0.24, 0.21], [0.25, 0.22], [0.232, 0.22], [0.22, 0.05], [0, 0.03]], 0.72, 0.205, 0, mats.copper, 22);
}

/** The pot before the kitchen's fire on its three feet: `z` out from the wall. */
export function cauldron(node: Node, mats: CastleMats, z: number): void {
  const belly = [[0, 0.45], [0.12, 0.455], [0.22, 0.49], [0.31, 0.6], [0.325, 0.7], [0.3, 0.81], [0.29, 0.83], [0.335, 0.87], [0.342, 0.885], [0.325, 0.888],
    [0.285, 0.83], [0.295, 0.7]] as const;
  vessel(node, belly, 0, 0.18, z, mats.iron, 22);
  for (const y of [0.66, 0.78]) fine(add(node, shapes.torus(y > 0.7 ? 0.312 : 0.327, 0.007, 4, 26).rotateX(Math.PI / 2), mats.iron, 0, 0.18 + y, z));
  // (a stew: dark by the iron, roots and greens afloat in it)
  fine(vessel(node, [[0.297, 0], [0.24, 0.006], [0, 0.01]], 0, 0.975, z, mats.clay, 20));
  const roots = framed(node, 0, 0.984, z);
  roots.name = 'stew vegetables';
  for (let k = 0; k < 17; k++) {
    const angle = k * 2.4, out = Math.sqrt((k + 0.5) / 17) * 0.25;
    const bit = fine(add(roots, shapes.sphere(0.022 + (k % 3) * 0.006, 7, 5), [mats.ochre, mats.cheese, mats.leaf, mats.crumb][k % 4], Math.cos(angle) * out, 0,
      Math.sin(angle) * out));
    bit.scale.y = 0.45;
  }
  keepApart(roots, true);
  // A salt cup in an iron cradle off the near leg, clear of the hot rim.
  const cup = framed(node, -0.415, 0.965, z + 0.325);
  bent(cup, [V(0.235, -0.405, -0.22), V(0.09, -0.27, -0.07), V(0, -0.09, 0), V(0, 0, 0)], 0.014, mats.iron, 14, 7);
  drum(cup, 0.081, 0.057, 0.017, 0, -0.015, 0, mats.iron, 14);
  vessel(cup, [[0.056, 0], [0.074, 0.046], [0.076, 0.08], [0.065, 0.08], [0.049, 0.012], [0, 0.012]],
    0, 0, 0, mats.clay, 14);
  const salt = add(cup, shapes.sphere(0.061, 12, 6), mats.page, 0, 0.064, 0);
  salt.name = 'hearth salt';
  salt.scale.y = 0.34;
  keepApart(salt);
  for (let k = 0; k < 3; k++) {
    const angle = (TAU * k) / 3 + Math.PI / 6;
    pole(node, V(Math.cos(angle) * 0.24, 0.12, z + Math.sin(angle) * 0.24), V(Math.cos(angle) * 0.2, 0.7, z + Math.sin(angle) * 0.2), 0.024, mats.iron, 7);
  }
  // (its handle let down behind its rim: hung from the chimney, its chain came out through the mantel's face)
  for (const side of [-1, 1]) fine(add(node, shapes.torus(0.026, 0.008, 5, 12).rotateY(Math.PI / 2), mats.iron, side * 0.35, 1.05, z));
  bent(node, [V(-0.35, 1.05, z), V(-0.36, 1.07, z - 0.12), V(-0.24, 1.085, z - 0.3), V(0, 1.09, z - 0.375), V(0.24, 1.085, z - 0.3),
    V(0.36, 1.07, z - 0.12), V(0.35, 1.05, z)], 0.011, mats.iron, 22, 6);
}

/** A rail hung from the joists over the table's end, its hams, onions and herbs: `high` to the joists. */
export function hangingRail(node: Node, mats: CastleMats, high: number): void {
  const y = 3.1;
  board(node, 3.5, 0.06, 0.06, 0, y - 0.03, 0, mats.timber);
  for (const side of [-1, 1]) {
    chain(node, mats, V(side * 1.5, y + 0.03, 0), V(side * 1.5, high, 0), 0.1);
    fine(add(node, shapes.torus(0.045, 0.01, 5, 12), mats.iron, side * 1.5, y, 0));
  }
  for (let k = 0; k < 9; k++) {
    const x = -1.52 + k * 0.38;
    if (k % 3 === 0) ham(node, mats, x, y - 0.03, 0, 0.14 + (k % 2) * 0.05);
    else if (k % 3 === 1) onions(node, mats, x, y - 0.03, 0, 7);
    else herbs(node, mats, x, y - 0.03, 0);
  }
}

/** A great tun lying on its side, its axis along z, its head to +z at `front`. */
function tun(node: Node, mats: CastleMats, x: number, y: number, front: number, r: number, long: number): void {
  const lying = framed(node, x, y, front - long);
  lying.rotation.x = Math.PI / 2;
  // (staves: the cooper's belly, a groove between each two)
  const belly = [[r * 0.84, 0], [r * 0.96, long * 0.3], [r, long * 0.5], [r * 0.96, long * 0.7], [r * 0.84, long]] as const;
  vessel(lying, [[r * 0.8, 0], ...belly, [r * 0.79, long], [r * 0.77, long - 0.08]], 0, 0, 0, mats.planks, 26);
  // (boarded: turned as one with the staves, its grain ran out from the middle like a sun)
  boardedHead(framed(lying, 0, long - 0.058, 0, Math.PI / 2), mats, r * 0.785, 7);
  for (const [at, out] of [[0.05, 0.862], [0.17, 0.918], [0.36, 0.98], [0.64, 0.98], [0.83, 0.918], [0.95, 0.862]]) {
    const hoop = [[r * out, -0.024], [r * out + 0.009, -0.022], [r * out + 0.009, 0.022], [r * out, 0.024]] as const;
    fine(vessel(lying, hoop, 0, at * long, 0, mats.iron, 26));
  }
  const head = framed(node, x, y, front - 0.05);
  board(head, 0.1, r * 1.5, 0.03, 0, -r * 0.75, 0.015, mats.timber);
  board(head, r * 1.36, 0.09, 0.026, 0, 0.1, 0.015, mats.timber);
  stud(head, 0, 0.145, 0.03, 0.028, mats.gold);
  // (its tap)
  pole(head, V(0, -r * 0.62, 0.02), V(0, -r * 0.62, 0.2), 0.022, mats.timber, 9);
  drum(head, 0.012, 0.018, 0.07, 0, -r * 0.62 - 0.07, 0.17, mats.timber, 8);
  turned(head, 'knob', 0.024, 0.07, 0, -r * 0.62 + 0.012, 0.15, mats.gold, 9);
}

/** Two tuns side by side on their cradle, a pail under one's tap. */
export function tuns(node: Node, mats: CastleMats): void {
  for (const x of [-0.62, 0.62]) tun(node, mats, x, 0.8, 0.62, 0.53, 1.24);
  for (const z of [-0.36, 0.36]) {
    board(node, 2.4, 0.14, 0.15, 0, 0, z, mats.timber, { ease: 0.016 });
    // (each in a cradle sawn to its round: chocks lying at angles read as rubble)
    for (const x of [-0.62, 0.62]) {
      const [half, r] = [0.45, 0.498];
      const cut = newOutline();
      cut.moveTo(-half, 0);
      cut.lineTo(half, 0);
      for (let k = 0; k <= 10; k++) {
        const across = half - 0.03 - (k / 10) * (half - 0.03) * 2;
        cut.lineTo(across, 0.8 - 0.14 - Math.sqrt(r * r - across * across));
      }
      add(node, sawnOut(cut, 0.1, 1, 0.006), mats.timber, x, 0.14, z);
    }
  }
  for (const x of [-1.05, 0, 1.05]) board(node, 0.13, 0.08, 0.6, x, 0.02, 0, mats.timber);
  frieze(node, mats, 'braid', 2.3, 0.09, 0, 0.07, 0.435);
}

/** The butter's churn: coopered, hooped, its dasher up. */
export function churn(node: Node, mats: CastleMats): void {
  vessel(node, [[0, 0], [0.21, 0], [0.215, 0.03], [0.15, 0.7], [0.158, 0.72], [0.17, 0.74], [0.165, 0.765], [0.05, 0.785], [0.028, 0.81], [0.018, 0.81]], 0,
    0, 0, mats.planks, 18);
  for (const [y, r] of [[0.09, 0.214], [0.3, 0.194], [0.63, 0.162]]) {
    fine(vessel(node, [[r - 0.004, -0.018], [r + 0.006, -0.017], [r + 0.003, 0.017], [r - 0.006, 0.018]], 0, y, 0, mats.iron, 18));
  }
  turned(node, 'post', 0.017, 0.5, 0, 0.8, 0, mats.timber, 8);
  turned(node, 'knob', 0.026, 0.05, 0, 1.29, 0, mats.timber, 9);
  for (const side of [-1, 1]) bent(node, [V(side * 0.17, 0.6, 0), V(side * 0.23, 0.58, 0), V(side * 0.235, 0.5, 0), V(side * 0.185, 0.47, 0)], 0.01, mats.iron, 7, 5);
}

/** The dressing board's things, its top at y: cheeses, a block with its cleaver, what the garden gave. */
export function dressingThings(node: Node, mats: CastleMats, y: number, cheeses: (x: number, up: number) => void): void {
  cheeses(-1.05, y);
  board(node, 0.56, 0.05, 0.36, -0.1, y, 0.04, mats.timber, { ease: 0.012 });
  const cleaver: Mesh = board(node, 0.2, 0.095, 0.007, -0.08, y + 0.052, 0.05, mats.steel, { ease: 0.002 });
  cleaver.rotation.z = 0.04;
  const grip = turned(node, 'short', 0.016, 0.13, 0.02, y + 0.13, 0.05, mats.leather, 8);
  grip.rotation.z = -Math.PI / 2;
  cabbage(node, mats, -0.28, y + 0.05, 0.04, 0.085);
  basket(node, mats, 0.55, y, 0, mats.leaf, 0.9);
  basket(node, mats, 1.02, y, 0.02, mats.red, 0.8);
}
