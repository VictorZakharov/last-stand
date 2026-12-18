import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, lathe, bar, curve } = miniature(g);
  base(78, F.ebony);
  bar(F.brass, [0, 20, -7], [0, 87, -7], 7);
  for (let i = -10; i <= 10; i++) {
    const a = i*.121;
    const at = (r: number, z: number): [number, number, number] => [Math.sin(a)*r, 76+Math.cos(a)*r, z];
    bar(F.walnut, at(0, 0), at(139, 0), 3);
    const [x, y] = at(102, 0);
    block(i%2 ? F.velvetRed : F.garnet, [x, y-36, i%2 ? 1 : -1], 17, 72, 4).rotation.z = -a;
    bar(F.gold, at(66, 4), at(140, 4), 1.5);
    oval(F.gold, at(125, 4), 6, 7, 2);
    if (i%2 === 0) oval(F.pearl, at(96+8*Math.cos(a*7), 4), 4, 6, 3, -a);
  }
  oval(F.gold, [0, 76, 4], 15, 15, 6);
  oval(F.ruby, [0, 76, 9], 9, 9, 4);
  curve(F.gold, [[0, 76, 7], [22, 67, 9], [34, 52, 9]], [2, 2, 3]);
  lathe(F.velvetRed, [[0, 24], [10, 24], [5, 46], [0, 54]], [34, 0, 9]);
};
