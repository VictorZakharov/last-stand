import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, lathe, bar, hoop } = miniature(g);
  base(95, F.moss);
  lathe(F.parchment, [[0, 20], [61, 20], [46, 159], [52, 178], [0, 178]], [0, 0, -12], 12);
  lathe(F.rosewood, [[0, 178], [65, 178], [53, 192], [8, 231], [0, 232]], [0, 0, -12], 12);
  for (const [y,r] of [[28, 61], [94, 54], [169, 50]]) hoop(F.walnut, [0, y, -12], r, 4);
  oval(F.walnut, [0, 36, 48], 16, 31, 6);
  for (const s of [-1, 1]) block(F.cobalt, [s*26, 101, 30], 15, 24, 7);
  bar(F.brass, [0, 158, 24], [0, 158, 79], 13);
  for (let i = 0; i < 4; i++) {
    const a = .61 + i*Math.PI/2;
    const at = (r: number, d: number): [number, number, number] =>
      [r*Math.sin(a)+d*Math.cos(a), 158+r*Math.cos(a)-d*Math.sin(a), 69];
    bar(F.walnut, at(0, 0), at(126, 0), 4);
    bar(F.walnut, at(38, 29), at(121, 29), 2);
    const [x, y] = at(80, 15);
    block(F.sand, [x, y-41, 65], 28, 82, 3).rotation.z = -a;
    for (let r = 38; r <= 122; r += 14) bar(F.bronze, at(r, 0), at(r, 30), 1.6);
  }
  oval(F.gold, [0, 158, 79], 10);
};
