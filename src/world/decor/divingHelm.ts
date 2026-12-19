import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, bar, curve, hoop, trace, jewel } = miniature(g);
  lathe(F.bronze, [[0, 0], [98, 0], [106, 6], [101, 19], [72, 44], [67, 56], [74, 65], [0, 66]]);
  hoop(F.brass, [0, 54, 0], 70, 5);
  oval(F.copper, [0, 136, 0], 94, 96, 91, 0, 32);
  for (const s of [-1, 1]) {
    bar(F.brass, [s*78, 139, 0], [s*99, 139, 0], 41);
    bar(F.velvetBlue, [s*98, 139, 0], [s*101, 139, 0], 31);
    for (const z of [-14, 0, 14]) bar(F.gold, [s*102, 109, z], [s*102, 169, z], 3);
    curve(F.brass, [[s*53, 210, 0], [s*48, 233, 0], [s*30, 240, 0], [0, 240, 0]], [6, 5, 5, 5]);
  }
  bar(F.bronze, [0, 135, 65], [0, 135, 97], 63);
  hoop(F.gold, [0, 135, 97], 58, 6, true);
  oval(F.velvetBlue, [0, 135, 96], 50, 50, 6, 0, 24);
  for (let i = 0; i < 12; i++) {
    const a = i*Math.PI/6;
    oval(F.pewter, [58*Math.sin(a), 135+58*Math.cos(a), 103], 3);
    oval(F.gold, [97*Math.sin(a), 24, 97*Math.cos(a)], 5);
  }
  for (const x of [-30, -10, 10, 30]) {
    const h = Math.sqrt(55*55-x*x);
    bar(F.brass, [x, 135-h, 104], [x, 135+h, 104], 2.5);
    bar(F.brass, [-h, 135+x, 104], [h, 135+x, 104], 2.5);
  }
  // Raised seams on the spun copper, with a rear air inlet and side valve.
  for (const a of [-.81, .81, -2.24, 2.24]) {
    const seam: [number, number, number][] = [];
    for (let i = -6; i <= 9; i++) {
      const b = i*Math.PI/18;
      seam.push([94*Math.sin(a)*Math.cos(b), 136+96*Math.sin(b), 91*Math.cos(a)*Math.cos(b)]);
      if (i%3 === 0) oval(F.brass, seam[seam.length-1], 3.6, 3.6, 3.6, 0, 8);
    }
    trace(F.bronze, seam, 2.5);
  }
  bar(F.brass, [0, 137, -80], [0, 137, -104], 23);
  hoop(F.copper, [0, 137, -104], 20, 4, true);
  bar(F.ebony, [0, 137, -101], [0, 137, -106], 15);
  for (const s of [-1, 1]) {
    hoop(F.copper, [s*100, 139, 0], 36, 4).rotation.z = Math.PI/2;
    bar(F.bronze, [s*55, 88, 44], [s*85, 88, 58], 13);
    jewel(F.turquoise, [s*85, 88, 58], 11, [s, 0, .47]);
    bar(F.brass, [s*56, 135, 102], [s*67, 135, 102], 6);
    bar(F.gold, [s*66, 122, 102], [s*66, 148, 102], 4);
  }
  hoop(F.brass, [0, 10, 0], 105, 2.5);
  hoop(F.gold, [0, 66, 0], 72, 2);
  hoop(F.copper, [0, 135, 101], 50, 2, true);
  oval(F.moonstone, [-20, 155, 101], 5, 10, 1, -.6);
};
