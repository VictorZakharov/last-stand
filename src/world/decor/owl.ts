// The Bronze Owl (data/decor.ts): a little owl cast in bronze, perched on a marble plinth: its egg of a body, wings
// folded to its sides, its round head with ear tufts, a hooked beak and two amber eyes, its feet gripping the plinth.
import { Geometry, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, setStone, slab } from '../decorKit';
import type { Mats } from '../rooms';

/** the plinth (m), and the body's and the head's middles and sizes over it */
const PLINTH = { w: 0.1, h: 0.03, d: 0.09 };
const BODY = { y: 0.078, r: [0.04, 0.052, 0.036] as const };
const HEAD = { y: 0.142, r: 0.033 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  slab(g, PLINTH.w, PLINTH.h, PLINTH.d, [0, 0, 0], F.marble);
  slab(g, PLINTH.w + 0.008, 0.006, PLINTH.d + 0.008, [0, 0, 0], F.marble);
  const ball = (r: number): Geometry => shapes.sphere(r, 20, 14);
  // (the body sits down on the plinth: its foot a few millimetres into its own feet's casting)
  part(g, ball(1).scale(...BODY.r), F.bronze, [0, BODY.y, 0]);
  for (const sx of [-1, 1]) {
    part(g, ball(1).scale(0.012, 0.044, 0.03), F.bronze, [sx * 0.034, BODY.y - 0.002, -0.004], [0.15, 0, sx * 0.12]);
    // (its feet: a foot of three toes gripping the plinth's front)
    for (const dx of [-0.006, 0, 0.006]) {
      part(g, ball(1).scale(0.004, 0.004, 0.011), F.bronze, [sx * 0.014 + dx, PLINTH.h + 0.003, 0.026]);
    }
  }
  part(g, ball(HEAD.r), F.bronze, [0, HEAD.y, 0.002]);
  // (the face: two shallow discs round the eyes, the eyes amber, the beak hooked down between)
  for (const sx of [-1, 1]) {
    part(g, ball(1).scale(0.014, 0.014, 0.006), F.bronze, [sx * 0.014, HEAD.y + 0.003, 0.028]);
    setStone(g, 0.0065, new Vec3(sx * 0.014, HEAD.y + 0.004, 0.0335), new Vec3(sx * 0.15, 0, 1),
      F.amber, F.bronze);
    part(g, shapes.cone(0.008, 0.026, 6), F.bronze, [sx * 0.022, HEAD.y + 0.032, 0],
      [0, 0, -sx * 0.35]);
  }
  part(g, shapes.cone(0.0045, 0.016, 6), F.bronze, [0, HEAD.y - 0.008, 0.034], [Math.PI - 0.35, 0, 0]);
  // (a short tail behind, down to the plinth)
  part(g, ball(1).scale(0.018, 0.008, 0.02), F.bronze, [0, PLINTH.h + 0.01, -0.03], [-0.5, 0, 0]);
}
