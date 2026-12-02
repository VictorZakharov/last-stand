// The Gem-set Crown (data/decor.ts): a small gold crown on a tasselled velvet cushion: a band chased with a rope and set round
// with rubies, sapphires and pearls, eight fleurons rising from it, four arches meeting over an orb with a cross, a
// crimson velvet cap showing inside, all on a deep red cushion with gold piping and a tassel at each corner, on a low walnut
// tray.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, slab, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the crown's band radius and height (m), the tray's height and the cushion's thickness over it */
const BAND = { r: 0.068, high: 0.034 };
const TRAY = 0.012, PILLOW = 0.044;

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the tray: a walnut slab with a brass edge, under a plump cushion with piping and four tassels)
  slab(g, 0.29, TRAY, 0.25, [0, 0, 0], F.walnut);
  // (its brass edge a hair under its top, showing round its side alone: level with it, the two tops flickered)
  slab(g, 0.294, 0.004, 0.254, [0, TRAY - 0.0055, 0], F.brass);
  part(g, shapes.box(0.25, PILLOW * 0.7, 0.21).translate(0, 0, 0), F.velvetRed, [0, TRAY + PILLOW * 0.35, 0]);
  part(g, shapes.sphere(1, 20, 10).scale(0.125, PILLOW * 0.55, 0.105), F.velvetRed, [0, TRAY + PILLOW * 0.62, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * 0.122, z = sz * 0.1;
    part(g, shapes.sphere(0.012, 8, 6), F.gold, [x, TRAY + PILLOW * 0.5, z]);
    part(g, shapes.cone(0.011, 0.034, 8), F.gold, [x + sx * 0.012, TRAY + 0.02, z + sz * 0.012], [sz * 0.5, 0, -sx * 0.5]);
    for (let k = 0; k < 4; k++) {
      part(g, shapes.cylinder(0.0014, 0.0014, 0.028, 4), F.gold,
        [x + sx * (0.016 + k * 0.003), TRAY + 0.0142, z + sz * (0.016 + (k % 2) * 0.003)]);
    }
  }
  const base = TRAY + PILLOW * 0.95;
  // (the crown's band: gold, a rope round its edges, the studs and the stones set in it)
  part(g, turned([[BAND.r - 0.003, 0], [BAND.r + 0.0025, 0], [BAND.r + 0.0025, BAND.high], [BAND.r - 0.003, BAND.high]], 40), F.gold, [0, base, 0]);
  // (an ermine roll round its foot: white fur, black tails dotted round it)
  ring(g, BAND.r + 0.006, 0.0072, F.fur, [0, base + 0.003], [0, 0], 48);
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2, r = BAND.r + 0.0128;
    part(g, shapes.cone(0.0022, 0.008, 5), F.ebony, [Math.sin(a) * r, base + 0.0015, Math.cos(a) * r], [Math.PI, 0, 0]);
  }
  ring(g, BAND.r + 0.0025, 0.0032, F.gold, [0, base + BAND.high - 0.002]);
  part(g, turned([[0, 0.014], [BAND.r - 0.002, 0.014], [BAND.r - 0.002, 0.019], [0, 0.019]], 30), F.velvetRed, [0, base, 0]);
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    const out = new Vec3(Math.sin(a), 0, Math.cos(a));
    const stone = k % 2 ? F.sapphire : F.ruby;
    setStone(g, 0.0095, out.clone().multiplyScalar(BAND.r + 0.0025).setY(base + BAND.high / 2), out, stone, F.gold);
    for (const s of [-1, 1]) {
      const b = a + s * 0.19;
      part(g, shapes.sphere(0.0046, 8, 6), F.pearl, [Math.sin(b) * (BAND.r + 0.004), base + BAND.high / 2 + (s > 0 ? 0.002 : -0.002), Math.cos(b) * (BAND.r + 0.004)]);
    }
    // (a fleuron: a leaf of gold up from the band between the stones' places, a pearl at its tip)
    const f = a + Math.PI / 8;
    const root = new Vec3(Math.sin(f) * BAND.r, base + BAND.high, Math.cos(f) * BAND.r);
    const leaf = new Node();
    leaf.position.copy(root);
    leaf.rotation.y = f;
    g.add(leaf);
    part(leaf, shapes.cone(0.008, 0.034, 4).scale(1, 1, 0.35), F.gold, [0, 0.017, 0]);
    part(leaf, shapes.sphere(0.0058, 8, 6), F.pearl, [0, 0.036, 0]);
    part(leaf, shapes.sphere(0.0038, 6, 4), F.gold, [0, 0.014, 0.004]);
  }
  // (four arches of gold rising from the band's points to meet over the middle, each a half-turn of rope)
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2;
    const arch = new Node();
    arch.position.set(0, base + BAND.high, 0);
    arch.rotation.y = a;
    g.add(arch);
    part(arch, shapes.torus(BAND.r * 0.98, 0.0042, 8, 32, Math.PI).scale(1, 0.62, 1), F.gold);
    // (a row of pearls up each arch, either side of its crest)
    for (let n = 1; n < 10; n++) {
      if (n === 5) continue;
      const t = (n / 10) * Math.PI;
      const x = Math.cos(t) * BAND.r * 0.98, y = Math.sin(t) * BAND.r * 0.98 * 0.62;
      part(arch, shapes.sphere(0.003, 8, 6), F.pearl, [x, y + 0.0035, 0.0032]);
      part(arch, shapes.sphere(0.003, 8, 6), F.pearl, [x, y + 0.0035, -0.0032]);
    }
  }
  // (the cap of red velvet inside the arches, rising under them)
  part(g, shapes.sphere(BAND.r * 0.93, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.56, 1), F.velvetRed,
    [0, base + BAND.high - 0.006, 0]);
  // (the orb where they meet, its band, and the cross on it)
  const top = base + BAND.high + BAND.r * 0.98 * 0.62;
  part(g, shapes.sphere(0.0165, 14, 10), F.gold, [0, top + 0.012, 0]);
  ring(g, 0.0166, 0.0016, F.sapphire, [0, top + 0.012]);
  part(g, shapes.box(0.005, 0.03, 0.005), F.gold, [0, top + 0.04, 0]);
  part(g, shapes.box(0.02, 0.005, 0.005), F.gold, [0, top + 0.045, 0]);
  setStone(g, 0.005, new Vec3(0, top + 0.018, 0.013), new Vec3(0, 0, 1), F.ruby, F.gold);
}
