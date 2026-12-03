// The Crouching Idol (data/decor.ts; an artifact): a squat little figure of green stone found walled up in the crypt,
// crouched with its arms round its knees, its head too big for it, a heavy brow over two chips of amber for eyes, a wide
// mouth, a crest of three blunt spines, on a slab of slate with a gilt band cut along its front.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, gemCut, line, part, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the slab's height, and where the body and the head sit over it (m) */
const BASE = 0.022;
const BODY = { y: BASE + 0.06, r: 0.052 };
const HEAD = { y: BASE + 0.142, r: 0.046 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const stone = F.greenstone;
  // (the slab: slate, a gilt band along its front face standing a hair proud)
  slab(g, 0.14, BASE, 0.11, [0, 0, 0], F.slate);
  part(g, shapes.box(0.12, 0.005, 0.0012), F.gold, [0, BASE / 2, 0.0556]);
  // (the body: a squat egg, its haunches either side, sitting on the slab)
  part(g, shapes.sphere(1, 20, 14).scale(BODY.r, BODY.r * 1.08, BODY.r * 0.86), stone, [0, BODY.y, -0.008]);
  for (const side of [-1, 1]) {
    part(g, shapes.sphere(0.03, 14, 10).scale(1, 0.75, 1.15), stone, [side * 0.038, BASE + 0.022, -0.004]);
    // (the knees drawn up before it, the shins down to the feet on the slab)
    part(g, shapes.sphere(0.022, 14, 10), stone, [side * 0.024, BASE + 0.072, 0.036]);
    line(g, [side * 0.024, BASE + 0.07, 0.036], [side * 0.024, BASE + 0.012, 0.04], 0.016, stone, 10);
    part(g, shapes.sphere(1, 12, 8).scale(0.018, 0.011, 0.026), stone, [side * 0.024, BASE + 0.01, 0.046]);
    // (the arms round the knees: from the shoulder down and in, the hands meeting before the shins)
    line(g, [side * 0.05, BASE + 0.1, -0.002], [side * 0.046, BASE + 0.062, 0.03], 0.012, stone, 10);
    line(g, [side * 0.046, BASE + 0.062, 0.03], [side * 0.012, BASE + 0.056, 0.058], 0.01, stone, 10);
    part(g, shapes.sphere(0.013, 12, 8), stone, [side * 0.046, BASE + 0.062, 0.03]);
  }
  part(g, shapes.sphere(1, 12, 8).scale(0.022, 0.012, 0.012), stone, [0, BASE + 0.056, 0.062]);
  // (the head: big, a little forward over the knees, a heavy brow ridge, ears, a wide flat nose and a mouth cut in)
  part(g, shapes.sphere(1, 22, 16).scale(HEAD.r, HEAD.r * 0.92, HEAD.r * 0.9), stone, [0, HEAD.y, 0.004]);
  part(g, shapes.capsule(0.009, 0.05, 4, 10).rotateZ(Math.PI / 2), stone, [0, HEAD.y + 0.012, 0.034]);
  for (const side of [-1, 1]) {
    part(g, shapes.sphere(1, 10, 8).scale(0.008, 0.016, 0.012), stone, [side * 0.046, HEAD.y, 0]);
    // (the eyes: amber chips set in hollows under the brow)
    part(g, shapes.sphere(0.0095, 12, 8).scale(1, 0.8, 0.5), F.ebony, [side * 0.018, HEAD.y + 0.001, 0.0372]);
    part(g, gemCut(0.0068), F.amber, [side * 0.018, HEAD.y + 0.001, 0.0385], [Math.PI / 2, 0, 0]);
  }
  part(g, shapes.sphere(1, 12, 8).scale(0.011, 0.009, 0.01), stone, [0, HEAD.y - 0.012, 0.04]);
  part(g, shapes.box(0.032, 0.0035, 0.004), F.ebony, [0, HEAD.y - 0.027, 0.0365]);
  // (the crest: three blunt spines along the crown, the middle one tallest)
  for (const [x, tall, lean] of [[-0.018, 0.022, -0.35], [0, 0.03, 0], [0.018, 0.022, 0.35]] as const) {
    part(g, shapes.cone(0.009, tall, 10), stone, [x, HEAD.y + HEAD.r * 0.84 + tall / 2 - 0.004, -0.004], [0, 0, -lean]);
  }
}
