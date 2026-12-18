import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, block, oval, bar, trace, jewel } = miniature(g);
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
    // Rubric, short words of ink and an illuminated initial on each leaf.
    for (let i = 0; i < 13; i++) {
      const y = 166-9*i;
      const start = i < 5 ? 63 : 24;
      for (let x = start; x < 96;) {
        const n = Math.min(99-x, 7+Math.round(7*(1+Math.sin(i*37+x*4+s))));
        block(i%5 ? F.walnut : F.garnet, [s*(x+n/2), y, 21], n, 1.8, 1);
        bar(F.walnut, [s*(x+2), y-.8, 21.6], [s*(x+3), y+3, 21.6], .65);
        x += n+4;
      }
    }
    block(F.gold, [s*40, 126, 21], 36, 46, 2);
    block(s === 1 ? F.cobalt : F.garnet, [s*40, 129, 22], 31, 40, 2);
  }
  trace(F.gold, [[-51, 136, 25], [-41, 163, 25], [-30, 136, 25]], 2);
  bar(F.ivory, [-47, 146, 25], [-36, 146, 25], 1.6);
  oval(F.gold, [40, 149, 24], 9, 9, 2);
  for (let i = 0; i < 8; i++) {
    const a = i*Math.PI/4;
    bar(F.gold, [40, 149, 24], [40+13*Math.sin(a), 149+15*Math.cos(a), 24], 1);
  }
  block(F.velvetRed, [7, 17, 24], 9, 177, 2);
  block(F.gold, [7, 16, 24], 11, 4, 3);
  for (const s of [-1, 1]) {
    block(F.brass, [s*76, 20, 21], 15, 18, 7);
    jewel(F.garnet, [s*76, 31, 25], 5);
    for (const y of [44, 179]) {
      for (const x of [15, 109]) {
        block(F.gold, [s*x, y-4, 22], 8, 8, 2);
        oval(F.garnet, [s*x, y, 23], 2.6);
      }
    }
    for (const x of [10, 114]) bar(F.gold, [s*x, 38, 21], [s*x, 185, 21], 1);
    for (let i = 0; i < 8; i++) {
      oval(i%2 ? F.cobalt : F.garnet, [s*109, 56+i*16, 23], 2.4, 4, 1.5, .45*s, 8);
    }
  }
};
