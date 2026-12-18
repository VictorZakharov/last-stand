import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, oval, bar, curve } = miniature(g);
  base(81);
  bar(F.brass, [0, 20, -8], [0, 150, -8], 4);
  oval(F.bronze, [0, 137, 0], 12, 56, 11);
  oval(F.pearl, [0, 159, 0], 16, 21, 15);
  for (const s of [-1, 1]) {
    curve(F.brass, [[s*4, 172, 0], [s*17, 196, 0], [s*36, 212, 0]], [3, 2, 1]);
    for (const [x, y, w, h, a] of [[44, 116, 36, 48, .74], [63, 175, 39, 72, -1.04]]) {
      oval(F.ebony, [s*x, y, 0], w, h, 8, s*a);
      oval(F.turquoise, [s*x, y, 4], w-6, h-6, 7, s*a);
      oval(F.gold, [s*x, y, 10], 16, 16, 3);
      oval(F.cobalt, [s*x, y, 12], 12, 12, 3);
      oval(F.moonstone, [s*x, y+3, 15], 6, 6, 3);
      for (let j = -2; j <= 2; j++) {
        const t = j*.5;
        oval(F.pearl, [s*(x + (w-8)*Math.sin(t)*Math.cos(a) - (h-8)*Math.cos(t)*Math.sin(a)*Math.sign(y-140)),
          y + (w-8)*Math.sin(t)*Math.sin(a) + (h-8)*Math.cos(t)*Math.cos(a)*Math.sign(y-140), 9], 3);
      }
    }
    curve(F.jade, [[s*50, 91, 0], [s*69, 61, 0], [s*92, 43, 0]], [11, 6, 1]);
  }
};
