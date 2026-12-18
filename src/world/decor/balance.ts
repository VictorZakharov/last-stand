import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, oval, lathe, bar, curve, hoop } = miniature(g);
  base(74, F.ebony);
  lathe(F.brass, [[0, 20], [40, 20], [35, 27], [19, 34], [13, 56], [7, 65], [6, 212],
    [12, 219], [9, 233], [4, 241], [0, 246]]);
  for (const s of [-1, 1]) {
    curve(F.gold, [[0, 210, 0], [s*32, 218, 0], [s*69, 207, 0], [s*88, 211, 0]], [8, 5, 4, 3]);
    hoop(F.brass, [s*87, 204, 0], 7, 2, true);
    for (let i = 0; i < 3; i++) {
      const a = i * Math.PI * 2 / 3;
      bar(F.gold, [s*87, 198, 0], [s*87+42*Math.sin(a), 98, 42*Math.cos(a)], 1.4);
    }
    lathe(F.bronze, [[0, 75], [20, 78], [39, 90], [44, 98], [41, 99], [35, 91], [18, 82], [0, 79]], [s*87, 0, 0]);
    hoop(F.gold, [s*87, 98, 0], 43, 2);
    oval(s < 0 ? F.ruby : F.sapphire, [s*87, 91, 0], 19, 13, 17);
  }
  oval(F.garnet, [0, 211, 9], 9, 9, 5);
  bar(F.gold, [0, 211, 11], [0, 168, 11], 2);
};
