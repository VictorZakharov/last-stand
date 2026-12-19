import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, curve, hoop, bar } = miniature(g);
  lathe(F.porcelain, [[0, 0], [43, 0], [45, 6], [41, 12], [65, 24], [77, 51], [77, 71],
    [68, 94], [47, 110], [48, 117], [0, 117]], [0, 0, 0], 48);
  curve(F.cobalt, [[54, 43, 0], [91, 60, 0], [105, 88, 0], [115, 110, 0], [128, 119, 0]], [25, 19, 13, 10, 10]);
  curve(F.cobalt, [[-56, 90, 0], [-95, 115, 0], [-109, 114, 0], [-120, 107, 0], [-126, 94, 0],
    [-127, 78, 0], [-122, 61, 0], [-110, 46, 0], [-91, 35, 0], [-60, 28, 0]],
    [10, 8, 8, 8, 8, 8, 8, 7, 8, 10]);
  lathe(F.cobalt, [[0, 116], [54, 116], [50, 122], [34, 132], [12, 136], [0, 137]]);
  oval(F.gold, [0, 143, 0], 12, 10, 12);
  for (const [r, y] of [[44, 7], [65, 24], [69, 93], [54, 117]]) hoop(F.gold, [0, y, 0], r, 2);
  // Lobed blue flowers brushed around the swelling sides.
  for (let i = 0; i < 8; i++) {
    const a = i*Math.PI/4, x = Math.sin(a), z = Math.cos(a);
    for (let j = 0; j < 8; j++) {
      const b = j*Math.PI/4, d = 13*Math.sin(b);
      const p: [number, number, number] = [76*x+d*z, 61+13*Math.cos(b), 76*z-d*x];
      oval(F.cobalt, p, 5, 12, 3, 0, 10).rotation.set(0, a, -b, 'YXZ');
      oval(F.moonstone, [p[0]+2*x, p[1], p[2]+2*z], 1.6, 6, 1.7, 0, 8).rotation.set(0, a, -b, 'YXZ');
    }
    oval(F.gold, [78*x, 61, 78*z], 6);
    oval(F.cobalt, [71*x+29*z, 61, 71*z-29*x], 3, 8, 2, 0, 8).rotation.y = a+.39;
    oval(F.porcelain, [32*x, 132, 32*z], 4, 3, 11, 0, 10).rotation.set(.35, a, 0, 'YXZ');
  }
  for (const [r, y] of [[43, 11], [71, 35], [72, 84], [57, 103], [17, 136]]) hoop(F.cobalt, [0, y, 0], r, 1.9);
  bar(F.gold, [123, 115, 0], [133, 123, 0], 13);
  bar(F.ebony, [132, 122, 0], [134, 123.6, 0], 9);
  for (const [x, y] of [[-95, 115], [-127, 78], [-110, 46], [107, 93]]) {
    oval(F.gold, [x, y, 0], 10, 9, 10);
  }
};
