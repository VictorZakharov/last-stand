import { painted, shaped } from '../decorCarve';
import { part, turned, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, bar, trace, hoop } = miniature(g);
  base(73, F.ebony);
  bar(F.bronze, [0, 19, -23], [0, 136, -23], 6);

  // The two bouts pinch in at the bridge. Flatten the front and back of each
  // section, leaving a round bevel for the purfling to follow.
  const bouts: [number, number][] = [[0, 26], [19, 27], [36, 32], [48, 42], [54, 54],
    [55, 66], [52, 78], [46, 87], [44, 92], [47, 96], [37, 97], [32, 102],
    [31, 112], [34, 120], [43, 123], [40, 127], [42, 136], [45, 147],
    [44, 158], [39, 169], [29, 178], [17, 183], [0, 185]];
  const body = shaped(turned(bouts, 48), v => {
    const edge = Math.hypot(v.x, v.z);
    v.z = Math.sign(v.z)*Math.pow(Math.abs(v.z)/(edge || 1), .4)*Math.min(edge, 21);
  });
  part(g, painted(body, ({ x, y, z }) => {
    const flame = .83 + .15*Math.sin(y*.77 + Math.sin(x*.13)) + .08*Math.sin(x*1.7);
    const stain = flame * Math.pow(Math.abs(z)/21, 2);
    return [.077+.42*stain, .012+.092*stain, .006+.011*stain];
  }).scale(.001, .001, .001), F.paintedGloss);
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) {
      trace(F.sand, bouts.map(([r, y]) => [s*r*.89, y, z*Math.min(r, 21)*.86]), 1.3);
    }
    trace(F.ebony, [[s*16, 124, 20], [s*22, 120, 19], [s*23, 114, 19],
      [s*18, 97, 20], [s*19, 91, 21], [s*26, 90, 21]], 2);
    for (const [x, y] of [[16, 124], [26, 90]]) oval(F.ebony, [s*x, y, 20], 3.6, 4, 2);
    bar(F.gold, [s*35, 20, 0], [s*32, 46, 10], 4);
    bar(F.brass, [s*33, 34, 5], [s*33, 35, 24], 3);
    oval(F.leather, [s*33, 38, 24], 5, 7, 4);
  }
  block(F.rosewood, [0, 150, 2], 14, 118, 23);
  block(F.ebony, [0, 134, 19], 19, 103, 12);
  oval(F.rosewood, [0, 272, 6], 16, 20, 15);
  hoop(F.gold, [0, 274, 19], 10, 2, true);
  oval(F.walnut, [0, 274, 21], 6, 7, 3);
  block(F.ivory, [0, 230, 24], 19, 3, 5);
  oval(F.ebony, [0, 58, 23], 12, 27, 6);
  oval(F.walnut, [-26, 48, 23], 19, 13, 6, -.4);
  block(F.sand, [0, 100, 24], 33, 6, 11);
  for (let i = 0; i < 4; i++) {
    const x = i%2 ? -21 : 21, y = 236+i*9;
    bar(F.ebony, [0, y, 8], [x, y, 8], 2);
    oval(F.ebony, [x, y, 8], 5, 6, 5);
    oval(F.gold, [x, y, 13], 2);
    const dx = i*5-7.5;
    oval(F.gold, [dx, 71, 28], 1.8);
    trace(F.pearl, [[dx, 71, 28], [dx, 104, 30], [dx*.72, 231, 27], [dx*.72, y, 10]], .84);
  }
};
