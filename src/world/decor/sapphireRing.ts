// The Sapphire Ring (data/decor.ts): a silver ring with an oval sapphire in a halo of eight small diamonds, its shoulders
// scrolled, laid on a plump tufted velvet cushion with a button in its middle, piped in silver and tasselled at the corners,
// in a shallow silver dish on three ball feet.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the dish: a shallow round of silver on three ball feet, its rim beaded)
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI * 2 / 3 + 0.5;
    part(g, shapes.sphere(0.011, 8, 6), F.silver, [Math.sin(a) * 0.08, 0.009, Math.cos(a) * 0.08]);
  }
  part(g, turned([[0, 0.01], [0.06, 0.01], [0.11, 0.02], [0.125, 0.034], [0.122, 0.036], [0.105, 0.028], [0.05, 0.02], [0, 0.02]], 36), F.silver);
  for (let k = 0; k < 30; k++) {
    const a = k * Math.PI / 15;
    part(g, shapes.sphere(0.0042, 6, 4), F.silver, [Math.sin(a) * 0.1235, 0.0365, Math.cos(a) * 0.1235]);
  }
  // (the cushion: a pillow of blue velvet, plump in the middle, pinched at four tufts, silver piping round its seam)
  const pillow = new Node();
  pillow.position.set(0, 0.026, 0);
  g.add(pillow);
  part(pillow, shapes.sphere(1, 24, 14).scale(0.092, 0.03, 0.092), F.velvetRed, [0, 0.02, 0]);
  ring(pillow, 0.092, 0.003, F.silver, [0, 0.017]);
  part(pillow, shapes.sphere(0.0065, 8, 6), F.silver, [0, 0.048, -0.04]);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    part(pillow, shapes.sphere(0.006, 8, 6), F.silver, [Math.sin(a) * 0.052, 0.036, Math.cos(a) * 0.052]);
    const out = new Vec3(Math.sin(a), 0, Math.cos(a));
    part(pillow, shapes.cone(0.009, 0.026, 8), F.silver, [out.x * 0.1, 0.012, out.z * 0.1], [out.z * 0.6, 0, -out.x * 0.6]);
  }
  // (the ring: a silver hoop, scrolled shoulders, the oval sapphire in a halo of eight diamonds, lying on its side)
  const hoop = new Node();
  hoop.position.set(0, 0.058, 0.014);
  hoop.rotation.x = 0.28;
  hoop.scale.setScalar(1.8);
  pillow.add(hoop);
  part(hoop, shapes.torus(0.0125, 0.0028, 8, 24).rotateY(Math.PI / 2), F.silver, [0, 0.0125, 0]);
  for (const s of [-1, 1]) {
    part(hoop, shapes.sphere(1, 8, 6).scale(0.0036, 0.0036, 0.006), F.silver, [0, 0.0235, s * 0.0075], [s * 0.4, 0, 0]);
  }
  part(hoop, shapes.cylinder(0.012, 0.007, 0.007, 12), F.silver, [0, 0.0262, 0]);
  setStone(hoop, 0.0105, new Vec3(0, 0.0305, 0), new Vec3(0, 1, 0), F.sapphire, F.silver);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    part(hoop, shapes.sphere(0.0028, 6, 5), F.moonstone, [Math.sin(a) * 0.0145, 0.0332, Math.cos(a) * 0.0145]);
  }
}
