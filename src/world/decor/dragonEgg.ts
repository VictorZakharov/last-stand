import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, oval, lathe, curve, hoop } = miniature(g);
  base(78, F.slate);
  lathe(F.bronze, [[0, 20], [53, 20], [39, 33], [35, 46], [61, 57], [68, 74], [0, 74]]);
  const rows = [51, 64, 69, 69, 65, 59, 51, 40, 27, 15];
  lathe(F.greenstone, [[0, 59], ...rows.map((r, i): [number, number] => [r, 74+18*i]), [0, 243]]);
  for (const [i, r] of rows.entries()) {
    const n = Math.max(5, Math.round(r/4));
    for (let j = 0; j < n; j++) {
      const a = (j + i%2/2) * 2*Math.PI/n;
      const scale = oval(i >= 7 || (i+j)%5 ? F.jade : F.turquoise,
        [r*Math.sin(a), 74+18*i, r*Math.cos(a)], Math.min(15, r * .42), 16, 5, 0, 10);
      scale.rotation.y = a;
      scale.rotation.order = 'YXZ';
      scale.rotation.x = Math.atan2((rows[i+1] ?? 0)-r, 18);
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2*Math.PI / 7;
    curve(F.gold, [[47*Math.sin(a), 49, 47*Math.cos(a)], [71*Math.sin(a), 77, 71*Math.cos(a)],
      [73*Math.sin(a), 113, 73*Math.cos(a)]], [7, 6, 1]);
  }
  hoop(F.gold, [0, 72, 0], 68, 3);
};
