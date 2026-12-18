import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, bar, curve, hoop } = miniature(g);
  lathe(F.bronze, [[0, 0], [98, 0], [106, 6], [101, 19], [72, 44], [67, 56], [74, 65], [0, 66]]);
  hoop(F.brass, [0, 54, 0], 70, 5);
  oval(F.copper, [0, 136, 0], 94, 96, 91);
  for (const s of [-1, 1]) {
    bar(F.brass, [s*78, 139, 0], [s*99, 139, 0], 41);
    bar(F.velvetBlue, [s*98, 139, 0], [s*101, 139, 0], 31);
    for (const z of [-14, 0, 14]) bar(F.gold, [s*102, 109, z], [s*102, 169, z], 3);
    curve(F.brass, [[s*53, 210, 0], [s*48, 233, 0], [s*30, 240, 0], [0, 240, 0]], [6, 5, 5, 5]);
  }
  bar(F.bronze, [0, 135, 65], [0, 135, 97], 63);
  hoop(F.gold, [0, 135, 97], 58, 6, true);
  oval(F.velvetBlue, [0, 135, 96], 50, 50, 6);
  for (let i = 0; i < 12; i++) {
    const a = i*Math.PI/6;
    oval(F.pewter, [58*Math.sin(a), 135+58*Math.cos(a), 103], 3);
    oval(F.gold, [97*Math.sin(a), 24, 97*Math.cos(a)], 5);
  }
  for (const x of [-30, -10, 10, 30]) {
    const h = Math.sqrt(55*55-x*x);
    bar(F.brass, [x, 135-h, 104], [x, 135+h, 104], 2.5);
    bar(F.brass, [-h, 135+x, 104], [h, 135+x, 104], 2.5);
  }
};
