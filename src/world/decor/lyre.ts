import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, bar, curve, hoop, trace, jewel } = miniature(g);
  base(85);
  oval(F.rosewood, [0, 54, 0], 78, 38, 31);
  oval(F.sand, [0, 54, 10], 72, 33, 25);
  for (const s of [-1, 1]) {
    curve(F.bronze, [[s*49, 51, 0], [s*81, 86, 0], [s*88, 128, 0], [s*76, 173, 0],
      [s*73, 208, 0], [s*85, 231, 0], [s*100, 239, 0]], [17, 14, 12, 10, 10, 7, 2]);
    hoop(F.gold, [s*73, 203, 0], 11, 3);
    oval(F.turquoise, [s*73, 203, 10], 6);
  }
  bar(F.gold, [-85, 195, 0], [85, 195, 0], 6);
  block(F.ebony, [0, 63, 31], 99, 6, 6);
  for (let i = -4; i <= 4; i++) {
    bar(F.pearl, [i*11, 67, 34], [i*15, 195, 6], 1);
    oval(F.gold, [i*11, 66, 34], 2);
    bar(F.brass, [i*15, 194, 0], [i*15, 194, 9], 3);
    oval(F.rosewood, [i*15, 201, 0], 4, 7, 4);
  }
  hoop(F.gold, [0, 45, 33], 12, 2, true);
  oval(F.ebony, [0, 45, 33], 10, 10, 2);
  jewel(F.amber, [0, 45, 35], 6);
  for (let i = 0; i < 12; i++) {
    const a = i*Math.PI/6;
    oval(F.brass, [16*Math.sin(a), 45+16*Math.cos(a), 32], 1.7, 4, 1.5, -a, 8);
  }
  for (const s of [-1, 1]) {
    // Scrolls turned back on themselves at the top of the yoke.
    hoop(F.brass, [s*96, 227, 0], 12, 4, true);
    jewel(F.turquoise, [s*96, 227, 2], 8);
    trace(F.gold, [[s*47, 60, 20], [s*80, 86, 15.7], [s*88, 128, 13.7],
      [s*76, 173, 11.7], [s*73, 196, 11.7]], 2);
    for (const [x, y, r] of [[82, 94, 14], [88, 127, 12], [77, 168, 11]]) {
      hoop(F.gold, [s*x, y, 0], r, 2);
      jewel(F.turquoise, [s*x, y, r], 5);
    }
    for (let i = 0; i < 4; i++) {
      const x = 25+i*9, z = 9+24*Math.sqrt(1-(x/72)**2);
      oval(F.walnut, [s*x, 49+i*2, z], 4, 9, 2, -.63*s, 10);
      oval(F.gold, [s*x, 49+i*2, z+1], 2, 6, 2, -.63*s, 8);
    }
  }
};
