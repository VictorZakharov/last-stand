// The doors of the Ember & Oak's lodgings (data/houses/tavern.ts `TAVERN_LOFT.rooms`): each a frame of two posts and
// a head sitting on them, and a boarded leaf cut to that opening, hung on two strap hinges from one post, standing open
// by as much as its room has for it. From Kenneth's list of 24 Dec 2026: "I dont think the door would close here",
// "door goes through lantern", "Top of frame has flickering issue with object overlap foir door frame".
import { Mesh, Node } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { box, drum, type Mats } from './rooms';
import { DIVIDER } from './wall';

/** A doorway in a partition `thick` through (m): half the way between its posts' middles and how high its head is, its
 *  posts' width and how far they stand proud of the plaster either side, its head's height, the leaf's thickness and
 *  the gap left round it. */
export const DOORWAY = { half: 0.65, high: 2.45, post: 0.1, proud: 0.03, head: 0.13, leaf: 0.042, gap: 0.006, inset: 0.03 };
const { half, high, post, proud, head, leaf, gap, inset } = DOORWAY;
const hinges = [0.26, high - 0.26];
/** half the clear way between its posts' faces (m) */
export const CLEAR = half + inset - post / 2;
/** how far from the doorway's middle its frame reaches, its posts' and its head's outer faces alike (m) */
export const FRAME_OUT = half + inset + post / 2;
/** the leaf's width (m) */
export const LEAF_WIDE = CLEAR * 2 - gap * 2;

/** One lodger's door: its middle along the corridor, which side of it the leaf hangs from (-1 the west), and how far
 *  it stands open (rad). */
export interface Door { x: number; hinge: 1 | -1; open: number; number: number }

/** The name of the line a body is kept off where door `number` stands `open` or shut: shut, it's a wall between two rooms. */
export const leafLine = (number: number, open: boolean): string => (open ? `lodgers' door ${number} open` : `${DIVIDER} door ${number}`);

/** Where a door's pins stand on the room's side of its partition's plane (`into` the room's way along z), and where its
 *  free edge is standing `open` (m, from the partition's own plane). */
export function doorLine({ x, hinge }: Door, open: number, into: 1 | -1, thick: number) {
  const px = x + hinge * CLEAR, pz = into * (thick / 2 + proud + 0.004), long = LEAF_WIDE + gap;
  return { px, pz, ex: px - hinge * Math.cos(open) * long, ez: pz + into * Math.sin(open) * long };
}

/** The frame of the doorway at `x`, z 0 the partition's middle, its floor at y 0: what stands under `cut` into `low`,
 *  the rest into `tops`, with pins on its head for the room's number, on the corridor's side (`-into`). */
export function doorFrame(low: Node, tops: Node, M: Mats, door: Door, z: number, y: number, into: 1 | -1, thick: number, cut: number): void {
  const deep = thick + proud * 2;
  for (const s of [-1, 1]) {
    const at = door.x + s * (half + inset);
    box(low, post, cut, deep, at, y, z, M.timber);
    box(tops, post, high - cut, deep, at, y + cut, z, M.timber);
  }
  // (the head sits on the posts, its ends flush with their outer faces and its faces a hair proud of theirs)
  box(tops, FRAME_OUT * 2, head, deep + 0.012, door.x, y + high, z, M.oak);
  for (let k = 0; k < door.number; k++) {
    const pin = new Mesh(shapes.sphere(0.014, 10, 6), M.brass);
    pin.position.set(door.x + (k - (door.number - 1) / 2) * 0.05, y + high + head / 2, z - into * (deep / 2 + 0.006));
    tops.add(pin);
  }
}

/** A ring to pull the leaf by on its face `way` along z, at (x, y): a plate, its staple and the ring hanging. */
function pull(g: Node, M: Mats, x: number, y: number, z: number, way: number): void {
  box(g, 0.05, 0.15, 0.006, x, y - 0.075, z + way * 0.003, M.doorIron);
  const staple = drum(g, 0.011, 0.013, 0.018, 0, 0, 0, M.doorIron, 10);
  staple.rotation.x = way * Math.PI / 2;
  staple.position.set(x, y + 0.02, z + way * 0.013);
  const ring = new Mesh(shapes.torus(0.034, 0.0055, 7, 20), M.doorIron);
  ring.position.set(x, y - 0.012, z + way * 0.017);
  ring.castShadow = true;
  g.add(ring);
}

/** The leaf of `door`, its pins at its own origin on the room's face of it: five boards, three ledges across them with
 *  a brace between, two straps, its rings and its latch. Shut it reaches along `-hinge`. */
export function doorLeaf(M: Mats, door: Door, into: 1 | -1): Node {
  const g = new Node(), way = -door.hinge, tall = high - gap * 2 - 0.008, boards = 5, wide = LEAF_WIDE / boards;
  const middle = -into * (leaf / 2 + 0.004), room = -into * 0.004, hall = -into * (leaf + 0.004);
  const along = (d: number): number => way * (gap + d);
  for (let k = 0; k < boards; k++) {
    // (each board a hair off its neighbour's depth, and a dark joint between: one flat sheet read as no boards at all)
    box(g, wide - 0.005, tall, leaf - (k % 2) * 0.004, along(wide * (k + 0.5)), 0.014, middle, M.oak);
  }
  box(g, LEAF_WIDE - 0.01, tall - 0.02, 0.016, along(LEAF_WIDE / 2), 0.024, middle, M.timber);
  // (the ledges on the corridor's face, chamfered short of the posts, and the brace up from the hinges' side)
  const ledges = [0.2, 0.96, high - 0.32], thick = 0.022;
  for (const y of ledges) box(g, LEAF_WIDE - 0.1, 0.12, thick, along(LEAF_WIDE / 2), y, hall - into * thick / 2, M.panel);
  for (const [from, to] of [[ledges[0] + 0.12, ledges[1]], [ledges[1] + 0.12, ledges[2]]]) {
    const rise = to - from, run = LEAF_WIDE - 0.32, brace = box(g, 0.1, Math.hypot(rise, run) - 0.07, thick - 0.004, 0, 0, 0, M.panel);
    brace.position.set(along(LEAF_WIDE / 2), (from + to) / 2, hall - into * (thick - 0.004) / 2);
    brace.rotation.z = -way * Math.atan2(run, rise);
  }
  // (the straps on the room's face, tapering to a spade, nailed; each rolled round the pin it turns on)
  for (const y of hinges) {
    for (const [from, to, h] of [[0, 0.34, 0.05], [0.34, 0.62, 0.036], [0.62, 0.68, 0.06]]) {
      box(g, to - from, h, 0.007, along((from + to) / 2), y - h / 2, room + into * 0.0035, M.doorIron);
    }
    for (const d of [0.07, 0.22, 0.4, 0.55]) {
      const nail = new Mesh(shapes.sphere(0.008, 8, 5), M.doorIron);
      nail.position.set(along(d), y, room + into * 0.008);
      g.add(nail);
    }
    drum(g, 0.014, 0.014, 0.07, 0, y - 0.035, into * 0.006, M.doorIron, 12);
    drum(g, 0.009, 0.009, 0.09, 0, y - 0.045, into * 0.006, M.iron, 10);
  }
  pull(g, M, along(LEAF_WIDE - 0.09), 1.0, room, into);
  pull(g, M, along(LEAF_WIDE - 0.075), 1.16, hall - into * 0.001, -into);
  // (the latch's bar on the room's face, its tongue at the leaf's free edge)
  box(g, 0.2, 0.026, 0.01, along(LEAF_WIDE - 0.1), 1.09, room + into * 0.005, M.doorIron);
  return g;
}

/** The low part of `door`'s leaf, `tall` high, as the walls' low parts are: what's left of it from above, where all over
 *  them is out of sight (a door shut was an unseen wall there). It lies within the leaf, a hair short of its faces. */
export function doorFoot(M: Mats, door: Door, into: 1 | -1, tall: number): Node {
  const g = new Node(), middle = -into * (leaf / 2 + 0.004), long = LEAF_WIDE - 0.012, at = -door.hinge * (gap + LEAF_WIDE / 2);
  box(g, long, tall - 0.03, leaf - 0.012, at, 0.02, middle, M.oak);
  // (its cut end, lighter: read from above as the plaster's is)
  box(g, long, 0.008, leaf - 0.012, at, tall - 0.01, middle, M.plaster);
  return g;
}

/** The plates on `door`'s posts that its hinges' pins stand in and its latch drops into. */
export function doorIrons(tops: Node, M: Mats, door: Door, z: number, y: number, into: 1 | -1, thick: number): void {
  const face = z + into * (thick / 2 + proud);
  for (const at of hinges) {
    box(tops, 0.06, 0.1, 0.006, door.x + door.hinge * (CLEAR + 0.045), y + at - 0.05, face + into * 0.003, M.doorIron);
  }
  box(tops, 0.03, 0.07, 0.016, door.x - door.hinge * (CLEAR + 0.022), y + 1.06, face + into * 0.008, M.doorIron);
}
