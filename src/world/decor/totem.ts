// The Thornwood Totem (data/decor.ts; an artifact): a little post carved by the forest's folk from black thornwood,
// three faces stacked one over another (a round-eyed owl at the top, a long face with a gaping mouth, a squat one with
// tusks), thorns standing out of its sides, moss in its cracks, wedged upright in a split stone.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the stone's height; the post's radius and where each face's middle is (m) */
const STONE = 0.04;
const POST = 0.034;
const FACES = { tusked: 0.075, gaping: 0.15, owl: 0.228 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const wood = F.thornwood;
  // (the stone: a low, rough round of grey rock, moss creeping over its edge)
  part(g, shapes.icosahedron(1, 1).scale(0.07, STONE / 2, 0.058), F.slate, [0, STONE / 2, 0]);
  part(g, shapes.sphere(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.03, 0.01, 0.022), F.moss, [-0.04, STONE * 0.78, 0.012]);
  // (the post: an eight-sided shaft from in the stone to over the owl, its tiers set apart by a carved ring)
  part(g, shapes.cylinder(POST * 0.92, POST, 0.25, 8), wood, [0, 0.015 + 0.125, 0], [0, Math.PI / 8, 0]);
  for (const y of [0.112, 0.19]) part(g, shapes.cylinder(POST + 0.004, POST + 0.004, 0.008, 8), wood, [0, y, 0], [0, Math.PI / 8, 0]);
  const front = POST * 0.94;
  // (the tusked face: a heavy brow, round eyes, a broad snout, two tusks curling up from its mouth)
  const t = FACES.tusked;
  part(g, shapes.box(0.05, 0.008, 0.012), wood, [0, t + 0.015, front]);
  for (const side of [-1, 1]) {
    part(g, shapes.sphere(0.006, 8, 6), F.moss, [side * 0.013, t + 0.006, front + 0.002]);
    part(g, shapes.cone(0.004, 0.022, 8), F.bone, [side * 0.016, t - 0.018, front + 0.006], [0.4, 0, side * 0.25]);
  }
  part(g, shapes.sphere(1, 10, 8).scale(0.014, 0.01, 0.01), wood, [0, t - 0.006, front + 0.004]);
  part(g, shapes.box(0.03, 0.004, 0.006), F.ebony, [0, t - 0.022, front]);
  // (the gaping face: long, its brows slanting, its mouth a dark open O)
  const m = FACES.gaping;
  for (const side of [-1, 1]) {
    part(g, shapes.box(0.018, 0.005, 0.01), wood, [side * 0.012, m + 0.022, front], [0, 0, side * 0.3]);
    part(g, shapes.box(0.01, 0.005, 0.004), F.ebony, [side * 0.012, m + 0.012, front + 0.001]);
  }
  part(g, shapes.capsule(0.003, 0.03, 2, 6), wood, [0, m + 0.004, front + 0.004]);
  part(g, shapes.torus(0.009, 0.0035, 6, 14), wood, [0, m - 0.022, front + 0.002]);
  part(g, shapes.circle(0.008, 14), F.ebony, [0, m - 0.022, front + 0.0015]);
  // (the owl: two great round eyes ringed, a hooked beak, ear tufts standing over the post's top, wings down its sides)
  const o = FACES.owl;
  for (const side of [-1, 1]) {
    part(g, shapes.torus(0.011, 0.003, 6, 16), wood, [side * 0.014, o + 0.006, front + 0.002]);
    part(g, shapes.sphere(0.0065, 10, 8), F.amber, [side * 0.014, o + 0.006, front + 0.001]);
    part(g, shapes.cone(0.008, 0.026, 6), wood, [side * 0.02, 0.265 + 0.01, 0], [0, 0, -side * 0.35]);
    part(g, shapes.sphere(1, 10, 8).scale(0.006, 0.03, 0.02), wood, [side * POST * 0.95, o - 0.018, 0]);
  }
  part(g, shapes.cone(0.005, 0.016, 6).rotateX(Math.PI), wood, [0, o - 0.01, front + 0.004]);
  part(g, turned([[0, 0], [POST * 0.95, 0], [POST * 0.6, 0.012], [0, 0.016]], 8), wood, [0, 0.264, 0]);
  // (the thorns: pale spikes out of its sides, between the faces, and moss in a crack)
  for (const [y, a] of [[0.05, 1.7], [0.1, -1.5], [0.13, 2.4], [0.175, -2.2], [0.205, 1.4], [0.05, -2.6]] as const) {
    part(g, shapes.cone(0.0045, 0.03, 6), F.bone, [Math.sin(a) * (POST + 0.012), y, Math.cos(a) * (POST + 0.012)],
      [Math.cos(a) * Math.PI / 2, 0, -Math.sin(a) * Math.PI / 2]);
  }
  part(g, shapes.sphere(1, 8, 6).scale(0.006, 0.02, 0.006), F.moss, [-POST * 0.9, 0.13, POST * 0.4]);
}
