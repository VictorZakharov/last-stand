// The Glazed Urn (data/decor.ts, a grand piece): a great urn of white porcelain painted in cobalt, on a gilt foot, its belly
// banded and hung with painted garlands, two gilt handles rising from the shoulders to the neck, a domed lid with a gilt
// knob.
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the body's profile, [radius, height] from its foot up (m): a foot, a belly, a shoulder, a neck, a flared mouth */
const BODY: readonly (readonly [number, number])[] = [
  [0, 0.05], [0.05, 0.05], [0.058, 0.07], [0.09, 0.11], [0.112, 0.16], [0.116, 0.2], [0.104, 0.245], [0.07, 0.275],
  [0.048, 0.292], [0.042, 0.31], [0.05, 0.325], [0.066, 0.34], [0.064, 0.345], [0.04, 0.34], [0, 0.34],
];

export function model(root: Node, M: Mats): void {
  // (built a little large and brought to the pieces' height)
  const g = new Node();
  g.scale.setScalar(0.8);
  root.add(g);
  void M;
  const F = fineMats();
  // (a square gilt plinth under a turned socle)
  part(g, shapes.box(0.2, 0.014, 0.2), F.gold, [0, 0.007, 0]);
  part(g, turned([[0, 0.014], [0.082, 0.014], [0.088, 0.022], [0.07, 0.034], [0.056, 0.05], [0, 0.05]], 28), F.gold);
  // (the porcelain body, banded in cobalt: a wide band at the belly, narrow ones above and below, one at the mouth)
  part(g, turned(BODY, 36), F.porcelain);
  const band = (r0: number, h0: number, r1: number, h1: number): void =>
    void part(g, turned([[r0 - 0.001, h0], [r0 + 0.0012, h0], [r1 + 0.0012, h1], [r1 - 0.001, h1]], 36), F.cobalt);
  band(0.1, 0.14, 0.114, 0.16);
  band(0.115, 0.172, 0.1155, 0.188);
  band(0.107, 0.22, 0.101, 0.238);
  band(0.064, 0.328, 0.0665, 0.336);
  band(0.044, 0.298, 0.043, 0.305);
  // (garlands of little cobalt flowers and gilt leaves swagged round the belly)
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5;
    const x = Math.sin(a) * 0.1155, z = Math.cos(a) * 0.1155;
    part(g, shapes.sphere(0.0085, 8, 6), F.cobalt, [x, 0.18 + (k % 2) * 0.012, z]);
    part(g, shapes.sphere(0.004, 6, 4), F.gold, [Math.sin(a) * 0.1195, 0.18 + (k % 2) * 0.012, Math.cos(a) * 0.1195]);
    part(g, shapes.sphere(1, 8, 5).scale(0.012, 0.004, 0.006), F.jade,
      [Math.sin(a + 0.16) * 0.1155, 0.176 + (k % 2) * 0.012, Math.cos(a + 0.16) * 0.1155], [0, a + 0.16, 0.4]);
  }
  // (two gilt handles: an S of three arcs from the shoulder up to the neck, a scroll at each foot)
  for (const s of [-1, 1]) {
    const handle = new Node();
    handle.position.set(s * 0.085, 0.24, 0);
    g.add(handle);
    part(handle, shapes.torus(0.032, 0.0065, 6, 14, Math.PI * 1.1), F.gold, [s * 0.013, 0.026, 0], [0, 0, s > 0 ? -0.5 : Math.PI + 0.5 - Math.PI * 0.1]);
    part(handle, shapes.sphere(0.012, 8, 6), F.gold, [-s * 0.02, -0.004, 0]);
    part(handle, shapes.sphere(0.01, 8, 6), F.gold, [-s * 0.034, 0.05, 0]);
  }
  // (the lid: a domed cap over the mouth, a gilt ring, and a knob)
  part(g, turned([[0, 0.352], [0.04, 0.347], [0.05, 0.342], [0.052, 0.338], [0.038, 0.358], [0.02, 0.375], [0, 0.378]], 28), F.porcelain);
  part(g, shapes.torus(0.05, 0.003, 6, 28).rotateX(Math.PI / 2), F.gold, [0, 0.343, 0]);
  part(g, turned([[0, 0.372], [0.008, 0.372], [0.012, 0.382], [0.016, 0.394], [0.01, 0.405], [0, 0.408]], 14), F.gold);
}
