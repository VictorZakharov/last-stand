import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, hoop, carve, bar } = miniature(g);
  lathe(F.jade, [[0, 0], [52, 0], [58, 10], [88, 22], [102, 38], [96, 41], [84, 28], [0, 22]]);
  hoop(F.gold, [0, 39, 0], 100, 3);
  oval(F.turquoise, [0, 32, 0], 93, 7, 93);
  oval(F.greenstone, [0, 40, 0], 33, 14, 33);
  for (let i = 0; i < 9; i++) {
    const a = i*2*Math.PI/9;
    oval(F.jade, [42*Math.sin(a), 40, 42*Math.cos(a)], 19, 4, 34, 0, 10)
      .rotation.set(-.13, a, 0, 'YXZ');
  }
  for (let row = 0; row < 3; row++) {
    const n = 11-row*2, r = 56-row*15;
    for (let i = 0; i < n; i++) {
      const a = (i + .5*row) * 2*Math.PI/n;
      // Curl the edges towards the centre and draw the tip into a point.
      const petal = carve([r*Math.sin(a), 59+row*10, r*Math.cos(a)], v => {
        v.z = v.z*5 - 11*v.x*v.x - 7*v.y*v.y;
        v.x *= 24*(1-.55*v.y);
        v.y *= 52;
      }, ({ x, y }) => {
        const t = (y+52)/104, vein = .1*Math.cos(x*.6);
        return [.13+.64*t+vein, .035+.11*row+.47*t*t, .32+.51*t+vein];
      }, 16);
      petal.rotation.set(1.17-.33*row, a, 0, 'YXZ');
    }
  }
  oval(F.gold, [0, 88, 0], 22, 18, 22);
  oval(F.amber, [0, 110, 0], 14, 22, 14);
  hoop(F.gold, [0, 9, 0], 57, 2);
  hoop(F.brass, [0, 25, 0], 91, 2);
  for (let i = 0; i < 18; i++) {
    const a = i*Math.PI/9, x = Math.sin(a), z = Math.cos(a);
    oval(F.cobalt, [93*x, 30, 93*z], 12, 6, 4, 0, 10).rotation.set(.72, a, 0, 'YXZ');
    oval(F.gold, [97*x, 31, 97*z], 2.5, 2.5, 2.5, 0, 6);
    bar(F.brass, [12*x, 90, 12*z], [22*x, 109+i%3*4, 22*z], 1);
    oval(F.gold, [22*x, 110+i%3*4, 22*z], 2.5, 4, 2.5, 0, 8);
  }
};
