import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, lathe, bar, curve, trace, jewel } = miniature(g);
  base(78, F.ebony);
  bar(F.brass, [0, 20, -7], [0, 87, -7], 7);
  for (let i = -10; i <= 10; i++) {
    const a = i*.121;
    const at = (r: number, z: number): [number, number, number] => [Math.sin(a)*r, 76+Math.cos(a)*r, z];
    bar(F.walnut, at(0, 0), at(139, 0), 3);
    const [x, y] = at(102, 0);
    block(i%2 ? F.velvetRed : F.garnet, [x, y-36, i%2 ? 1 : -1], 17, 72, 4).rotation.z = -a;
    bar(F.gold, at(66, 4.4), at(140, 4.4), 1.5);
    oval(F.gold, at(125, 4), 6, 7, 2);
    if (i < 10) {
      for (const r of [68, 73, 117, 135]) {
        bar(F.brass, at(r, 5), [Math.sin(a+.121)*r, 76+Math.cos(a+.121)*r, 5], 1.2);
      }
    }
    oval(F.garnet, at(125, 6), 3.5, 5, 2, -a, 8);
    oval(F.brass, at(58, 3), 1.9, 3, 2, -a, 6);
  }
  oval(F.gold, [0, 76, 4], 15, 15, 6);
  curve(F.gold, [[0, 76, 7], [22, 67, 9], [34, 52, 9]], [2, 2, 3]);
  lathe(F.velvetRed, [[0, 24], [10, 24], [5, 46], [0, 54]], [34, 0, 9]);
  // A flowering branch in relief travels across the silk pleats.
  trace(F.ebony, [[-112, 130, 6], [-76, 146, 6], [-43, 171, 6], [-14, 173, 6],
    [14, 166, 6], [45, 168, 6], [79, 147, 6]], 2.4);
  trace(F.walnut, [[-43, 171, 6], [-39, 182, 6], [-29, 187, 6]], 1.7);
  trace(F.walnut, [[-14, 173, 6], [3, 187, 6], [28, 187, 6]], 1.7);
  for (const [x, y] of [[-83, 149], [-58, 157], [-32, 184], [-18, 168], [6, 184], [31, 185], [45, 167], [74, 150]]) {
    for (let i = 0; i < 5; i++) {
      const a = i*Math.PI*.4;
      oval(F.pearl, [x+5*Math.sin(a), y+5*Math.cos(a), 7], 3.2, 5, 2.2, -a, 8);
    }
    oval(F.gold, [x, y, 9], 3, 3, 2, 0, 8);
  }
  jewel(F.ruby, [0, 76, 9], 10);
  oval(F.gold, [34, 46, 9], 7, 3, 7);
  for (let i = -2; i <= 2; i++) bar(F.copper, [34+i*2, 45, 13], [34+i*4, 25.5, 16], .9);
};
