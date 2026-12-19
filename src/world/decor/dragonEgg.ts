import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, oval, lathe, curve, hoop, carve, jewel } = miniature(g);
  base(78, F.slate);
  lathe(F.bronze, [[0, 20], [53, 20], [39, 33], [35, 46], [61, 57], [68, 74], [0, 74]]);
  const rows = [51, 64, 69, 69, 65, 59, 51, 40, 27, 15];
  lathe(F.greenstone, [[0, 59], ...rows.map((r, i): [number, number] => [r, 74+18*i]), [0, 243]]);
  for (const [i, r] of rows.entries()) {
    const n = Math.max(5, Math.round(r/4));
    for (let j = 0; j < n; j++) {
      const a = (j + i%2/2) * 2*Math.PI/n;
      const w = Math.min(15, r*.42);
      const streak = .8+.2*Math.sin(j*7+i*11);
      const scale = carve([r*Math.sin(a), 74+18*i, r*Math.cos(a)], v => {
        v.x *= w*(1+.32*v.y);
        v.z = 5*v.z-2*Math.abs(v.x)/w-2*v.y;
        v.y *= 18;
      }, ({ x, y, z }) => {
        const sheen = Math.max(0, .55 + .09*z - .028*y - .3*Math.abs(x)/w)*streak;
        return [.008+.015*sheen, .046+.32*sheen, .052+(.14+.12*i/9)*sheen];
      }, 9);
      if ((j+2*i)%4 === 0 && i > 0 && i < 8) {
        oval(F.gold, [(r+5)*Math.sin(a), 72+18*i, (r+5)*Math.cos(a)], 1.6, 5, 1.6, 0, 6);
      }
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
  hoop(F.brass, [0, 29, 0], 44, 2);
  hoop(F.gold, [0, 49, 0], 42, 2);
  for (let i = 0; i < 7; i++) {
    const a = i*2*Math.PI/7, x = Math.sin(a), z = Math.cos(a);
    jewel(F.emerald, [74*x, 84, 74*z], 4.5, [x, 0, z]);
    const b = a+Math.PI/7;
    oval(F.gold, [55*Math.sin(b), 56, 55*Math.cos(b)], 4, 10, 4).rotation.set(.84, b, 0, 'YXZ');
  }
};
