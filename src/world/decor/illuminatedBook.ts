import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, block, oval, bar } = miniature(g);
  block(F.walnut, [0, 0, 0], 200, 12, 96);
  block(F.brass, [0, 12, 0], 187, 4, 86);
  block(F.rosewood, [0, 16, 0], 170, 7, 76);
  bar(F.ebony, [0, 20, -20], [0, 125, -20], 15);
  bar(F.gold, [0, 28, 0], [0, 198, 0], 10);
  for (const s of [-1, 1]) {
    block(F.velvetBlue, [s*63, 27, -4], 126, 169, 12);
    block(F.gold, [s*62, 32, 3], 117, 158, 15);
    block(F.parchment, [s*62, 33, 6], 115, 156, 15);
    for (const x of [15, 109]) bar(F.bronze, [s*x, 44, 22], [s*x, 179, 22], 1.3);
    for (const y of [44, 179]) bar(F.bronze, [s*15, y, 22], [s*109, y, 22], 1.3);
    for (let i = 0; i < 10; i++) {
      const x = i < 3 ? 62 : 25;
      block(i%4 ? F.walnut : F.garnet, [s*(x+98)/2, 160-i*11, 21], 98-x, 3, 1.4);
    }
    block(F.cobalt, [s*41, 134, 21], 30, 34, 2);
    oval(F.gold, [s*41, 151, 23], 10, 12, 2);
    oval(F.ruby, [s*41, 151, 25], 5, 7, 2);
  }
  block(F.velvetRed, [7, 17, 24], 9, 177, 2);
};
