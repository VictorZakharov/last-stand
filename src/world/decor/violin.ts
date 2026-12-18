import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, bar, curve, hoop } = miniature(g);
  base(73, F.ebony);
  bar(F.bronze, [0, 19, -23], [0, 136, -23], 6);
  for (const [y, w, h] of [[71, 56, 47], [110, 33, 42], [148, 47, 35]]) {
    oval(F.rosewood, [0, y, 0], w, h, 22);
    oval(F.rosewood, [0, y, 5], w-3, h-3, 19);
  }
  block(F.rosewood, [0, 150, 2], 14, 112, 23);
  block(F.ebony, [0, 134, 13], 19, 103, 13);
  oval(F.rosewood, [0, 272, 6], 16, 20, 15);
  hoop(F.gold, [0, 274, 19], 10, 2, true);
  for (let i = 0; i < 4; i++) {
    const x = i%2 ? -21 : 21;
    bar(F.ebony, [0, 236+i*9, 8], [x, 236+i*9, 8], 2);
    oval(F.ebony, [x, 236+i*9, 8], 5, 6, 5);
    bar(F.pearl, [i*5-7.5, 65, 29], [i*5-7.5, 231, 26], .8);
  }
  for (const s of [-1, 1]) {
    curve(F.ebony, [[s*24, 126, 19], [s*19, 121, 21], [s*22, 98, 21], [s*17, 93, 21]], [3, 1.8, 1.8, 3]);
    bar(F.gold, [s*35, 20, 0], [s*32, 46, 10], 4);
  }
  oval(F.ebony, [0, 58, 23], 12, 27, 6);
  block(F.sand, [0, 100, 20], 33, 6, 9);
};
