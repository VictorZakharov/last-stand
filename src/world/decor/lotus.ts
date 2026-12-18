import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, hoop } = miniature(g);
  lathe(F.jade, [[0, 0], [52, 0], [58, 10], [88, 22], [102, 38], [96, 41], [84, 28], [0, 22]]);
  hoop(F.gold, [0, 39, 0], 100, 3);
  oval(F.turquoise, [0, 32, 0], 93, 7, 93);
  for (let row = 0; row < 3; row++) {
    const n = 11-row*2, r = 56-row*15;
    for (let i = 0; i < n; i++) {
      const a = (i + .5*row) * 2*Math.PI/n;
      const petal = oval([F.amethyst, F.moonstone, F.pearl][row], [r*Math.sin(a), 59+row*10, r*Math.cos(a)], 21, 49, 10);
      petal.rotation.set(1.09-.35*row, a, 0, 'YXZ');
    }
  }
  oval(F.gold, [0, 88, 0], 22, 18, 22);
  oval(F.amber, [0, 110, 0], 14, 22, 14);
};
