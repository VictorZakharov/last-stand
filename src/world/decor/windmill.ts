import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, lathe, bar, hoop, trace } = miniature(g);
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
    trace(F.walnut, [at(38, 0), at(80, 29), at(121, 0)], 1.6);
    for (const r of [38, 80, 121]) oval(F.gold, at(r, 0), 3, 3, 4, 0, 8);
    const [x, y] = at(80, 15);
    block(F.sand, [x, y-41, 65], 28, 82, 3).rotation.z = -a;
    for (let r = 38; r <= 122; r += 14) bar(F.bronze, at(r, 0), at(r, 30), 1.6);
  }
  oval(F.gold, [0, 158, 79], 10);
  hoop(F.copper, [0, 158, 82], 11, 2, true);
  lathe(F.walnut, [[49, 89], [72, 89], [72, 96], [49, 96]], [0, 0, -12], 16);
  hoop(F.brass, [0, 121, -12], 69, 2.5);
  hoop(F.walnut, [0, 110, -12], 69, 1.5);
  for (let i = 0; i < 16; i++) {
    const a = i*Math.PI/8, x = Math.sin(a), z = Math.cos(a);
    bar(F.walnut, [69*x, 92, 69*z-12], [69*x, 122, 69*z-12], 2);
    if (i%2 === 0) bar(F.walnut, [54*x, 72, 54*z-12], [69*x, 91, 69*z-12], 3);
    block(F.slate, [60*x, 20.7, 60*z-12], 21, 13, 7).rotation.y = a;
    if (i%4 === 0) {
      for (const s of [-1, 1]) {
        bar(F.walnut, [49*x, 97, 49*z-12], [45*x+s*26*z, 161, 45*z-s*26*x-12], 3);
      }
    }
  }
  for (const s of [-1, 1]) {
    block(F.brass, [s*26, 109, 34], 16, 2, 2);
    block(F.brass, [s*26, 101.6, 34], 2, 22.4, 2.4);
    trace(F.walnut, [[s*17, 19, 51], [s*17, 49, 51], [s*11, 63, 51], [0, 68, 51]], 3);
  }
  for (const y of [29, 51]) bar(F.bronze, [-12, y, 53], [11, y, 53], 2);
  oval(F.gold, [7, 41, 54], 2.5);
  for (const [r, y] of [[62, 182], [44, 200], [23, 219]]) hoop(F.copper, [0, y, -12], r, 1.6);
  oval(F.brass, [0, 233, -12], 7);
};
