import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, lathe, hoop } = miniature(g);
  base(91, F.greenstone);
  for (const [x, z, h, r] of [[0, -18, 193, 44], [-48, 22, 102, 24], [44, 25, 132, 28]]) {
    lathe(F.marble, [[0, 20], [r+6, 20], [r, 37], [r-3, h-27], [r+3, h-16], [r+3, h], [0, h]], [x, 0, z], 12);
    lathe(F.cobalt, [[0, h], [r+12, h], [r+10, h+7], [r-5, h+23], [3, h+2*r], [0, h+2*r]], [x, 0, z]);
    for (const y of [h-15, h]) hoop(F.brass, [x, y, z], r+3, 2);
    oval(F.gold, [x, h+2*r, z], 6);
    for (let j = 0; j < 8; j++) {
      const a = j*Math.PI/4;
      const arch = oval(F.ebony, [x+(r-2)*Math.sin(a), h-39, z+(r-2)*Math.cos(a)], 6, 14, 4);
      arch.rotation.y = a;
      oval(F.amber, [x+(r+1)*Math.sin(a), h-40, z+(r+1)*Math.cos(a)], 4, 10, 3).rotation.y = a;
    }
  }
  oval(F.walnut, [0, 38, 27], 17, 32, 6);
  block(F.slate, [0, 19, 47], 36, 10, 34);
  block(F.slate, [0, 29, 40], 31, 8, 21);
};
