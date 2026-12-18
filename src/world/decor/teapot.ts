import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, curve, hoop } = miniature(g);
  lathe(F.porcelain, [[0, 0], [43, 0], [45, 6], [41, 12], [65, 24], [77, 51], [77, 71],
    [68, 94], [47, 110], [48, 117], [0, 117]], [0, 0, 0], 48);
  curve(F.cobalt, [[54, 43, 0], [91, 60, 0], [105, 88, 0], [115, 110, 0], [132, 121, 0]], [25, 19, 13, 10, 12]);
  curve(F.cobalt, [[-56, 90, 0], [-95, 115, 0], [-120, 107, 0], [-127, 78, 0], [-110, 46, 0], [-60, 28, 0]],
    [10, 8, 8, 8, 7, 10]);
  lathe(F.cobalt, [[0, 116], [54, 116], [50, 122], [34, 132], [12, 136], [0, 137]]);
  oval(F.gold, [0, 143, 0], 12, 10, 12);
  for (const [r, y] of [[44, 7], [65, 24], [69, 93], [54, 117]]) hoop(F.gold, [0, y, 0], r, 2);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const petal = oval(F.cobalt, [76*Math.sin(a), 61, 76*Math.cos(a)], 10, 24, 4);
    petal.rotation.y = a;
    oval(F.gold, [79*Math.sin(a), 59, 79*Math.cos(a)], 4);
  }
};
