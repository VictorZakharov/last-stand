import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, oval, lathe, bar, curve, hoop, trace, jewel, block } = miniature(g);
  base(74, F.ebony);
  lathe(F.brass, [[0, 20], [40, 20], [35, 27], [19, 34], [13, 56], [7, 65], [6, 212],
    [12, 219], [9, 233], [4, 241], [0, 246]]);
  for (const s of [-1, 1]) {
    curve(F.gold, [[0, 210, 0], [s*32, 218, 0], [s*69, 207, 0], [s*88, 211, 0]], [8, 5, 4, 3]);
    trace(F.brass, [[s*6, 198, 0], [s*24, 194, 0], [s*46, 204, 0], [s*57, 211, 0]], 2);
    hoop(F.brass, [s*28, 205, 0], 10, 2, true);
    jewel(F.turquoise, [s*28, 205, 2], 9);
    hoop(F.brass, [s*87, 204, 0], 7, 2, true);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      for (let k = 1; k < 8; k++) {
        const d = 42*k/8;
        oval(F.brass, [s*87+d*Math.sin(a), 198-12.5*k, d*Math.cos(a)], 2.4, 3, 2.4, 0, 6);
      }
      bar(F.gold, [s*87, 198, 0], [s*87+42*Math.sin(a), 98, 42*Math.cos(a)], 1.4);
    }
    lathe(F.bronze, [[0, 75], [20, 78], [39, 90], [44, 98], [41, 99], [35, 91], [18, 82], [0, 79]], [s*87, 0, 0]);
    hoop(F.gold, [s*87, 98, 0], 43, 2);
    jewel(s < 0 ? F.ruby : F.sapphire, [s*87, 97, 0], 19, [-s*.22, .88, .42]);
    hoop(F.gold, [s*87, 84, 0], 30, 1.5);
  }

  for (const [r, y] of [[35, 28], [16, 48], [8, 72], [8, 133], [8, 190]]) hoop(F.gold, [0, y, 0], r, 2);
  for (let j = 0; j < 8; j++) {
    const a = j*Math.PI/4;
    bar(F.copper, [7*Math.sin(a), 73, 7*Math.cos(a)], [7*Math.sin(a), 131, 7*Math.cos(a)], 1.6);
  }
  block(F.walnut, [0, 153, 8], 56, 21, 6);
  for (let i = -4; i <= 4; i++) {
    bar(F.ivory, [i*6, 171, 12], [i*6, i%2 ? 165 : 161, 12], 1);
  }
  jewel(F.ruby, [0, 211, 10], 9);
  bar(F.gold, [0, 211, 13], [3, 161, 14], 1.7);
  oval(F.ruby, [3, 161, 15], 2.6);
};
