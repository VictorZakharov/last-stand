// The watch's quarters against the south wall: a long lean-to of framed and limewashed bays under slates, a door in its middle,
// a small leaded light in each bay, a bench by the door and the watch's helmets drying on its rail.
import { PLACES } from '../../data/castle';
import { Vec3, type LitMaterial, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { cage } from './fittings';
import { board, fine, framed, stud } from './joinery';
import { pole } from './kit';
import type { CastleMats } from './mats';
import { boxed, cuttable, meetBox, type Raising } from './raising';
import { EAVES, leanTo } from './roofing';
import { put } from './wallwork';

/** how wide and how deep it is, how many posts stand along its front, and how far in from them its wall is (m) */
const SIZE = { wide: 11, deep: 4.4, posts: 6, in: 0.26 };

/** A bay of its front `wide` across: its sill, its studs and rails, limewash between, a light or the door in it. */
function bay(node: Node, mats: CastleMats, wide: number, glass: LitMaterial, door: boolean): void {
  const high = EAVES.high - 0.12;
  if (door) {
    const half = 0.52, head = 1.98;
    for (const side of [-1, 1]) {
      const rest = wide / 2 - half;
      board(node, rest, high, 0.12, side * (half + rest / 2), 0, 0, mats.limewash, { ease: 0 });
      board(node, 0.15, head + 0.12, 0.17, side * (half + 0.06), 0, 0, mats.timber, { ease: 0.014 });
    }
    board(node, half * 2, high - head - 0.02, 0.12, 0, head + 0.02, 0, mats.limewash, { ease: 0 });
    board(node, half * 2 + 0.4, 0.17, 0.19, 0, head, 0, mats.timber, { ease: 0.014 });
    for (let k = 0; k < 5; k++) board(node, (half * 2) / 5 - 0.008, head - 0.05, 0.05, ((k + 0.5) / 5 - 0.5) * half * 2, 0.04, 0.01, mats.planks, { ease: 0.009 });
    for (const y of [0.35, 1.55]) {
      fine(board(node, half * 1.7, 0.07, 0.014, -0.06, y, 0.042, mats.iron, { ease: 0.003 }));
      for (let k = 0; k < 4; k++) stud(node, (k / 3 - 0.5) * half * 1.5 - 0.06, y + 0.035, 0.051, 0.013, mats.iron);
    }
    board(node, half * 2 + 0.5, 0.06, 0.6, 0, -0.012, 0.246, mats.trim, { ease: 0.02 });
    return;
  }
  board(node, wide - 0.004, high, 0.12, 0, 0, 0, mats.limewash, { ease: 0 });
  board(node, wide - 0.012, 0.4, 0.17, 0, 0, 0, mats.trim, { ease: 0.03 });
  for (const y of [0.4, 1.06, 2.0]) board(node, wide - 0.02, 0.12, 0.16, 0, y, 0, mats.timber, { ease: 0.012 });
  for (const x of [-0.5, 0.5]) board(node, 0.12, 0.84, 0.155, x, 1.17, 0, mats.timber, { ease: 0.012 });
  board(node, 0.88, 0.8, 0.02, 0, 1.18, 0.062, glass, { ease: 0, texel: 1 });
  for (const x of [-0.29, 0, 0.29]) fine(board(node, 0.022, 0.8, 0.02, x, 1.18, 0.076, mats.iron, { ease: 0 }));
  for (const y of [1.42, 1.72]) fine(board(node, 0.88, 0.02, 0.018, 0, y, 0.078, mats.iron, { ease: 0 }));
  for (const side of [-1, 1]) {
    // (a shutter folded back each side, and a brace under)
    board(node, 0.4, 0.8, 0.035, side * 0.78, 1.18, 0.09, mats.paintBlue, { ease: 0.008 });
    const brace = framed(node, side * wide * 0.26, 0.79, 0.024);
    brace.rotation.z = side * 0.62;
    board(brace, 0.1, 0.72, 0.12, 0, -0.36, 0, mats.timber, { ease: 0.01 });
  }
}

/** The quarters. */
export function barracks(raising: Raising): void {
  const { mats } = raising;
  const frame = PLACES.barracks;
  const { wide, deep, posts } = SIZE;
  const node = cuttable(raising, 'castle barracks', frame, boxed(-wide / 2 - 0.3, wide / 2 + 0.3, 0, deep + 0.5), EAVES.high + EAVES.rise + 0.2);
  leanTo(node, mats, wide, deep, 'slates', posts);
  const front = deep - SIZE.in;
  const each = (wide - 0.3) / (posts - 1);
  for (let k = 0; k < posts - 1; k++) bay(framed(node, (k - (posts - 2) / 2) * each, 0, front), mats, each - 0.1, mats.window, k === 2);
  for (const side of [-1, 1]) {
    // (its ends, boarded up into the slope)
    const boards = 14;
    for (let k = 0; k < boards; k++) {
      const z = ((k + 0.5) / boards) * (front - 0.1);
      board(node, 0.05, EAVES.high + EAVES.rise * (1 - z / deep) - 0.16, (front - 0.1) / boards - 0.008, side * (wide / 2 - 0.1), 0, z, mats.boards, { ease: 0.008 });
    }
  }
  // --- by its door: a bench, a lantern, and the rail the watch's kettle hats dry on ---
  const bench = framed(node, 2.7, 0, deep + 0.36);
  board(bench, 1.9, 0.06, 0.36, 0, 0.42, 0, mats.planks, { ease: 0.016 });
  for (const x of [-0.72, 0.72]) board(bench, 0.09, 0.42, 0.3, x, 0, 0, mats.timber, { ease: 0.012 });
  board(bench, 1.5, 0.08, 0.05, 0, 0.16, 0, mats.timber);
  cage(framed(node, 0.95, 0, deep + 0.05), mats, 0, 1.75, 0);
  const rail = framed(node, -2.5, 1.75, deep - 0.02);
  pole(rail, new Vec3(-0.8, 0, 0.12), new Vec3(0.8, 0, 0.12), 0.02, mats.timber, 7);
  for (const x of [-0.55, 0.05, 0.6]) {
    put(rail, shapes.sphere(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mats.steel, x, 0.02, 0.14);
    fine(put(rail, shapes.torus(0.165, 0.022, 5, 22).rotateX(Math.PI / 2), mats.steel, x, 0.02, 0.14));
  }
  meetBox(raising, frame, 'castle barracks', { x: [-wide / 2, wide / 2], y: [0, 3.2], z: [0, deep] }, { aloft: false });
  meetBox(raising, frame, 'castle barracks bench', { x: [1.75, 3.65], y: [0, 0.9], z: [deep, deep + 0.56] }, { aloft: false, line: true });
}
