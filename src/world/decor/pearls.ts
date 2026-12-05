// The Pearl Necklace (data/decor.ts): a three-strand necklace of graduated pearls with a gold clasp and a sapphire drop in a
// pearl-ringed gold setting, hung on a jeweller's neck stand of navy velvet (shoulders sloping into a long neck, a gold
// band at its foot), each strand high at the back of the neck and lower in front, on a turned walnut stem and round foot.
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fineMats, part, ring, setStone, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the neck stand's profile (radius, height), from its foot up */
const NECK: readonly (readonly [number, number])[] = [
  [0, 0], [0.1, 0], [0.1, 0.012], [0.088, 0.03], [0.066, 0.055], [0.046, 0.078], [0.034, 0.098], [0.03, 0.12], [0.03, 0.14],
  [0.026, 0.152], [0.016, 0.16], [0, 0.162],
];

/** The neck stand's radius at height `y` (m). */
function radiusAt(y: number): number {
  for (let k = 1; k < NECK.length; k++) {
    const [r0, y0] = NECK[k - 1], [r1, y1] = NECK[k];
    if (y <= y1 && y1 > y0) return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0));
  }
  return 0;
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  // (the foot and stem: a round foot with a brass band, a turned stem into the form's chest)
  part(g, turned([[0, 0], [0.1, 0], [0.104, 0.006], [0.094, 0.014], [0.07, 0.022], [0.034, 0.03], [0.02, 0.05], [0.026, 0.07],
    [0.016, 0.086], [0.02, 0.1], [0, 0.1]], 32), F.walnut);
  ring(g, 0.1, 0.0026, F.brass, [0, 0.008]);
  ring(g, 0.022, 0.0034, F.brass, [0, 0.07]);
  // (the neck form: a turned stand in navy velvet, shoulders sloping from its broad foot into a long neck with a rounded
  // top, a gold band at its foot: a jeweller's neck stand)
  const form = new Node();
  form.position.set(0, 0.1, 0);
  g.add(form);
  part(form, turned(NECK, 32), F.velvetBlue);
  ring(form, 0.1, 0.0024, F.gold, [0, 0.006]);
  // (the necklace: three strands of graduated pearls, each high at the back of the neck and hanging lower in front, the
  // longest lowest, its pearls lying on the stand's velvet)
  for (let i = 0; i < 3; i++) {
    const back = 0.1 - i * 0.008, drop = 0.026 + i * 0.016, size = 0.0062 - i * 0.0003;
    let last: Vec3 | null = null;
    for (let k = 0; k <= 400; k++) {
      const t = (k / 400 - 0.5) * Math.PI * 2;
      const y = back - drop * (1 + Math.cos(t)) / 2;
      const r = radiusAt(y) + size * 0.85;
      const at = new Vec3(Math.sin(t) * r, y, Math.cos(t) * r);
      const grow = 1 + 0.35 * ((1 + Math.cos(t)) / 2) ** 2;
      if (last && last.distanceTo(at) < size * grow * 2.05) continue;
      part(form, shapes.sphere(size * grow, 10, 8), F.pearl, [at.x, at.y, at.z]);
      last = at;
    }
  }
  // (the clasp at the back of the neck: a gold box with a pearl; the drop: a sapphire in gold ringed with seed pearls)
  part(form, shapes.box(0.016, 0.012, 0.01), F.gold, [0, 0.1, -radiusAt(0.1) - 0.005]);
  const lowest = 0.1 - 0.016 * 2 - 0.026;
  const front = radiusAt(lowest - 0.02) + 0.012;
  part(form, shapes.torus(0.005, 0.0014, 5, 10), F.gold, [0, lowest - 0.006, front - 0.002], [0, Math.PI / 2, 0]);
  setStone(form, 0.0125, new Vec3(0, lowest - 0.022, front), new Vec3(0, 0.25, 1), F.sapphire, F.gold);
  for (let k = 0; k < 10; k++) {
    const a = k * Math.PI / 5;
    part(form, shapes.sphere(0.0036, 6, 4), F.pearl, [Math.sin(a) * 0.0175, lowest - 0.022 + Math.cos(a) * 0.0175, front]);
  }
}

