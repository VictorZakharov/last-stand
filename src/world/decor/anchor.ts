import { Vec3 } from '../../engine/api/index.ts';
import { CatmullRom3, tube } from '../../engine/api/shapes/index.ts';
import { part, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, bar, curve, hoop, lathe, oval, trace, jewel } = miniature(g);
  base(85);
  bar(F.steel, [0, 20, 0], [0, 216, 0], 10);
  hoop(F.brass, [0, 233, 0], 23, 6, true);
  bar(F.walnut, [-82, 179, 0], [82, 179, 0], 10);
  for (const s of [-1, 1]) {
    for (const x of [55, 73]) bar(F.gold, [s*x, 179, 0], [s*(x+5), 179, 0], 11);
    curve(F.steel, [[0, 32, 0], [s*44, 47, 0], [s*76, 70, 0], [s*97, 112, 0]], [13, 10, 9, 5]);
    curve(F.gold, [[s*68, 88, 0], [s*91, 100, 0], [s*104, 128, 0]], [1, 13, 1]);
  }
  // Three strands wind together, tucked beneath the cuffs on the shank.
  for (let j = 0; j < 3; j++) {
    const rope: Vec3[] = [];
    for (let i = 0; i <= 96; i++) {
      const a = i*Math.PI/16, twist = i*.69+j*2*Math.PI/3;
      const r = 13+2.6*Math.sin(twist);
      rope.push(new Vec3(r*Math.sin(a), 45+i*1.21+2.6*Math.cos(twist), r*Math.cos(a)));
    }
    part(g, tube(new CatmullRom3(rope), 128, 3.1, 7).scale(.001, .001, .001), j ? F.sand : F.brass);
  }
  lathe(F.bronze, [[0, 19], [31, 19], [29, 24], [15, 32], [0, 32]]);
  for (const y of [45, 161, 195]) hoop(F.brass, [0, y, 0], 11, 2.6);
  jewel(F.sapphire, [0, 180, 10], 11);
  for (const s of [-1, 1]) {
    bar(F.brass, [s*14, 179, 0], [s*23, 179, 0], 12);
    for (const x of [18, 58, 75]) oval(F.pewter, [s*x, 179, 11], 2.5);
    trace(F.brass, [[s*6, 33, 12], [s*44, 47, 10], [s*76, 70, 9], [s*89, 98, 6]], 1.6);
    curve(F.brass, [[s*91, 99, 0], [s*104, 103, 0], [s*111, 87, 0]], [8, 7, 1]);
  }
};
