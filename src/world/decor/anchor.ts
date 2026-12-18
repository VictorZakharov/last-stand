import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, bar, curve, hoop } = miniature(g);
  base(85);
  bar(F.steel, [0, 20, 0], [0, 216, 0], 10);
  hoop(F.brass, [0, 233, 0], 23, 6, true);
  bar(F.walnut, [-82, 179, 0], [82, 179, 0], 10);
  for (const s of [-1, 1]) {
    for (const x of [55, 73]) bar(F.gold, [s*x, 179, 0], [s*(x+5), 179, 0], 11);
    curve(F.steel, [[0, 32, 0], [s*44, 47, 0], [s*76, 70, 0], [s*97, 112, 0]], [13, 10, 9, 5]);
    curve(F.gold, [[s*68, 88, 0], [s*91, 100, 0], [s*104, 128, 0]], [1, 13, 1]);
  }
  const rope: [number, number, number][] = [];
  for (let i = 0; i <= 36; i++) rope.push([15*Math.sin(i*.54), 58+i*3, 15*Math.cos(i*.54)]);
  curve(F.sand, rope, rope.map(() => 5));
};
