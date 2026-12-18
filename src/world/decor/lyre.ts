import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, bar, curve, hoop } = miniature(g);
  base(85);
  oval(F.rosewood, [0, 54, 0], 78, 38, 31);
  oval(F.sand, [0, 54, 9], 72, 33, 25);
  for (const s of [-1, 1]) {
    curve(F.bronze, [[s*49, 51, 0], [s*81, 86, 0], [s*88, 128, 0], [s*76, 173, 0],
      [s*73, 208, 0], [s*85, 231, 0], [s*100, 239, 0]], [17, 14, 12, 10, 10, 7, 2]);
    hoop(F.gold, [s*73, 203, 0], 11, 3);
    oval(F.turquoise, [s*73, 203, 10], 6);
  }
  bar(F.gold, [-84, 195, 0], [84, 195, 0], 6);
  block(F.ebony, [0, 63, 31], 99, 6, 6);
  for (let i = -4; i <= 4; i++) {
    bar(F.pearl, [i*11, 67, 34], [i*15, 195, 6], 1);
    oval(F.rosewood, [i*15, 201, 0], 4, 7, 4);
  }
  hoop(F.gold, [0, 45, 33], 12, 2, true);
  oval(F.ebony, [0, 45, 33], 10, 10, 2);
};
