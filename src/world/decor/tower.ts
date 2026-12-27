import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, lathe, hoop, trace, bar } = miniature(g);
  base(91, F.greenstone);
  for (const [x, z, h, r] of [[0, -18, 193, 44], [-48, 22, 102, 24], [44, 25, 132, 28]]) {
    lathe(F.marble, [[0, 20], [r+6, 20], [r, 37], [r-3, h-27], [r+3, h-16], [r+3, h], [0, h]], [x, 0, z], 12);
    lathe(F.cobalt, [[0, h], [r+12, h], [r+10, h+7], [r-5, h+23], [3, h+2*r], [0, h+2*r]], [x, 0, z]);
    for (const y of [h-15, h]) hoop(F.brass, [x, y, z], r+3, 2);
    const rise = 2*r-23;
    for (let i = 0; i < 4; i++) {
      const y = h+23+i*rise/4, w = (r-8)*(1-i/4)+3;
      lathe(F.cobalt, [[w-3, y-2], [w+3, y-2], [w+3, y], [w-3, y+5]], [x, 0, z], 16);
    }
    hoop(F.slate, [x, 36, z], r, 2);
    hoop(F.sand, [x, h-58, z], r-1, 2);
    for (let j = 0; j < 12; j++) {
      const a = j*Math.PI/6;
      block(F.sand, [x+(r+3)*Math.sin(a), h-14.7, z+(r+3)*Math.cos(a)], 6, 14, 6).rotation.y = a;
      if (j%2 === 0 && h > 110) {
        block(F.slate, [x+(r-1)*Math.sin(a), h-88, z+(r-1)*Math.cos(a)], 4, 17, 4).rotation.y = a;
      }
    }
    oval(F.gold, [x, h+2*r, z], 6);
    for (let j = 0; j < 8; j++) {
      const a = j*Math.PI/4;
      const arch = oval(F.ebony, [x+(r-2)*Math.sin(a), h-39, z+(r-2)*Math.cos(a)], 6, 14, 4, 0, 10);
      arch.rotation.y = a;
      oval(F.amber, [x+(r+1)*Math.sin(a), h-40, z+(r+1)*Math.cos(a)], 4, 10, 3, 0, 10).rotation.y = a;
    }
  }
  oval(F.walnut, [0, 38, 27], 17, 32, 6);
  block(F.slate, [0, 19, 47], 36, 10, 34);
  block(F.slate, [0, 29, 40], 31, 8, 21);
  // The keep's swallowtail and studded oak gate.
  bar(F.brass, [0, 281, -18], [0, 329, -18], 2);
  oval(F.gold, [0, 330, -18], 4);
  for (let i = 0; i < 10; i++) {
    const y = 302+2*Math.sin(i*.6), z = -18+4*Math.sin(i*.7);
    const notch = Math.max(0, i-5)*2;
    block(F.garnet, [3+i*5, y+notch, z], 5.3, 11.5-notch, 4);
    block(F.garnet, [3+i*5, y+11, z], 5.3, 11-notch, 4);
  }
  trace(F.brass, [[-18, 33, 32], [-18, 55, 32], [-13, 66, 32], [0, 74, 32],
    [13, 66, 32], [18, 55, 32], [18, 33, 32]], 3);
  for (const y of [42, 56]) bar(F.bronze, [-14, y, 33], [14, y, 33], 2);
  for (let i = -2; i <= 2; i++) bar(F.ebony, [i*5, 37, 33], [i*5, 66-Math.abs(i)*3, 33], .84);
  oval(F.gold, [5, 49, 34], 2.5);
};
