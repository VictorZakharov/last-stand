import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, oval, bar, curve } = miniature(g);
  base(86);
  for (let i = -6; i <= 6; i++) {
    const a = i*.236, x = Math.sin(a), y = Math.cos(a);
    oval(i%2 ? F.jade : F.greenstone, [x*69, 102+y*69, i%2 ? -26 : -31], 18, 68, 8, -a);
    bar(F.gold, [0, 102, -20], [x*100, 102+y*100, -20], 1.3);
    oval(F.turquoise, [x*113, 102+y*113, -21], 13, 21, 5, -a);
    oval(F.gold, [x*114, 102+y*114, -17], 10, 14, 4, -a);
    oval(F.sapphire, [x*114, 102+y*114, -13], 7, 10, 3, -a);
  }
  for (const s of [-1, 1]) {
    bar(F.gold, [s*14, 20, 12], [s*12, 69, 4], 4);
    oval(F.gold, [s*14, 22, 18], 9, 3, 14);
    for (const toe of [-1, 0, 1]) bar(F.brass, [s*14, 23, 21], [s*14+toe*9, 21, 37], 2);
  }
  oval(F.cobalt, [0, 78, 0], 36, 41, 36);
  curve(F.cobalt, [[0, 94, 17], [-5, 116, 25], [5, 149, 27], [0, 166, 30]], [24, 17, 11, 14]);
  oval(F.cobalt, [0, 170, 31], 20, 17, 18);
  for (const s of [-1, 1]) {
    oval(F.pearl, [s*11, 173, 44], 7, 4, 4);
    oval(F.ebony, [s*11, 173, 47], 3);
    oval(F.turquoise, [s*28, 81, 7], 14, 32, 20, s*.39);
  }
  curve(F.gold, [[0, 167, 46], [0, 162, 65]], [7, 1]);
  for (const i of [-1, 0, 1]) {
    bar(F.brass, [0, 184, 30], [i*10, 201, 30], 1.3);
    oval(F.turquoise, [i*10, 201, 30], 4);
  }
};
