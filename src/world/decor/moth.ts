import { Vec3 } from '../../engine/api/index.ts';
import { bothSides, fromPoints, painted } from '../decorCarve';
import { part, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

type Point = [number, number, number];

export const model: DecorModel = g => {
  const { F, base, oval, bar, lathe, trace, jewel } = miniature(g);
  base(76, F.ebony);
  lathe(F.brass, [[0, 19], [30, 19], [27, 24], [12, 28], [5, 39], [3, 155], [0, 155]], [0, 0, -9]);
  for (const s of [-1, 1]) {
    trace(F.brass, [[s*24, 21, -9], [s*13, 42, -9], [0, 52, -9]], 2);
    oval(F.jade, [s*13, 41, -9], 5, 11, 4, s*.55);
  }

  // Across a forewing from the shoulder to the swept tip (x, lower and upper
  // edges). Down a hindwing from the shoulder into the ribbon (y, left, right).
  const fore: Point[] = [[5, 150, 170], [20, 142, 186], [35, 140, 204], [48, 137, 217],
    [62, 140, 228], [74, 138, 235], [85, 146, 240], [97, 148, 243], [102, 160, 244],
    [113, 166, 244], [115, 178, 244], [125, 187, 243], [124, 199, 243], [132, 211, 241],
    [131, 222, 241], [142, 237, 238]];
  const hind: Point[] = [[161, 7, 43], [150, 6, 71], [137, 9, 91], [121, 11, 99],
    [111, 14, 92], [103, 14, 94], [96, 21, 84], [88, 24, 82], [81, 35, 71],
    [77, 46, 66], [66, 54, 64], [54, 56, 64], [42, 53, 65], [31, 46, 60], [25, 39, 49], [22, 34, 35]];

  for (const s of [-1, 1]) {
    for (const wing of [fore, hind]) {
      const upper = wing === fore;
      const z = (x: number, y: number) => upper ? .12*x + 2 : -.085*x + .035*(y-140);
      const at = (x: number, y: number, lift = 0): Point => [s*x, y, z(x, y)+lift];
      const strip = (i: number, t: number) => {
        const [a, b, c] = wing[i], d = b+t*(c-b);
        return upper ? at(a, d) : at(d, a);
      };
      const points: Vec3[] = [];
      const bands = upper ? [0, .06, .12, .18, .35, .58, .82, 1] : [0, .26, .53, .73, .8, .86, .92, 1];
      for (let i = 1; i < wing.length; i++) {
        for (let j = 1; j < bands.length; j++) {
          const a = new Vec3(...strip(i-1, bands[j-1])), b = new Vec3(...strip(i, bands[j-1]));
          const c = new Vec3(...strip(i, bands[j])), d = new Vec3(...strip(i-1, bands[j]));
          points.push(a, b, c, a, c, d);
        }
      }
      const enamel = painted(bothSides(fromPoints(points)), ({ x, y }) => {
        const [, left, right] = wing.find(([v]) => v === (upper ? Math.abs(x) : y))!;
        const u = ((upper ? y : Math.abs(x))-left)/(right-left);
        if (Math.abs(u-(upper ? .12 : .86)) < .05) return [.006, .01, .065];
        if (Math.abs(u-(upper ? .18 : .8)) < .02) return [.78, .46, .12];
        const t = upper ? (y-135)/107 : Math.abs(x)/95;
        const glow = Math.max(0, Math.sin(t*Math.PI)) * (.84+.14*Math.cos((x*x*.001+y)*.42));
        return [.007+.065*glow, .045+.58*glow, .16+.45*glow];
      });
      part(g, enamel.scale(.001, .001, .001), F.paintedGloss);
      for (const t of [0, 1]) {
        for (let i = 1; i < wing.length; i++) bar(F.brass, strip(i-1, t), strip(i, t), 1.6);
      }
      const border = upper ? .12 : .86;
      for (let i = 3; i < (upper ? 15 : 10); i += 2) {
        const end = strip(i, border);
        const root = upper ? at(19, 167) : at(15, 144);
        const middle = at(upper ? 46 : 24, upper ? 150+i*3.1 : 140-i*2.4);
        const bend = at(upper ? 46+i*3 : 43, upper ? 136+i*5 : 143-i*5);
        bar(F.greenstone, root, middle, 1);
        bar(F.greenstone, middle, bend, 1);
        bar(F.greenstone, bend, end, 1);
        oval(F.pearl, end, 2.6, 2.6, 3.3, 0, 8);
      }
      if (upper) {
        trace(F.brass, [at(19, 167, .8), at(42, 194, .8), at(79, 218, .8), at(105, 225, .8), at(138, 235, .8)], 1.3);
        for (const [x, y, a] of [[59, 211, .98], [77, 223, 1.1], [94, 230, 1.24], [111, 234, 1.37]]) {
          oval(F.turquoise, at(x, y), 2.9, 8, 1.8, -s*a, 8);
          oval(F.ivory, at(x, y, 1), 1.7, 5, 1.5, -s*a, 8);
        }
      }
      const [x, y, r] = upper ? [74, 191, 13] : [50, 118, 10];
      // Crescent of moonstone in a sapphire, dark on the trailing edge.
      oval(F.velvetBlue, at(x, y), r+5, r+7, 3, -s*.5, 20);
      oval(F.gold, at(x, y, 2), r+2, r+4, 3, -s*.5, 18);
      oval(F.sapphire, at(x, y, 4), r, r+2, 3, -s*.5, 18);
      oval(F.moonstone, at(x, y, 6), r*.4, r*.78, 2, -s*.55, 12);
      oval(F.turquoise, at(x+2, y+2, 7), r*.36, r*.69, 2, -s*.55, 12);
      if (!upper) oval(F.turquoise, at(53, 36), 4, 8, 2, -s*.55);
    }
    // Comb-like antennae.
    const antenna = (t: number): Point => [s*(4+34*t*t), 176+46*t, 6+5*t];
    trace(F.brass, Array.from({ length: 11 }, (_, i) => antenna(i/10)), 1.4);
    for (let i = 1; i < 10; i++) {
      const [x, y, z] = antenna(i/10), d = 7*Math.sin(i*Math.PI/10);
      bar(F.gold, [x-s*d, y+d, z], [x+s*d, y, z], .85);
    }
    oval(F.gold, antenna(1), 2.3, 4, 2, -s*.85);
  }
  oval(F.greenstone, [0, 123, 0], 9, 40, 9);
  for (let i = 0; i < 7; i++) {
    const w = 5+i*.93;
    oval(F.jade, [0, 90+i*8, 4], w, 7, w, 0, 10);
    oval(F.gold, [0, 92+i*8, 4], w+.5, 2, w+.5, 0, 10);
  }
  oval(F.pearl, [0, 155, 5], 13, 22, 13);
  for (let i = -3; i <= 3; i++) {
    oval(F.ivory, [i*3.5, 150+Math.abs(i)*2, 13-Math.abs(i)], 3, 13, 4, i*.17, 8);
  }
  oval(F.greenstone, [0, 175, 5], 11, 10, 10);
  jewel(F.turquoise, [0, 156, 19], 7);
  for (const s of [-1, 1]) {
    oval(F.ebony, [s*8, 176, 11], 5, 6, 5);
    oval(F.pearl, [s*9, 178, 15], 1.4);
  }
};
