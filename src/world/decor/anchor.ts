import { Vec2, Vec3 } from '../../engine/api/index.ts';
import { CatmullRom3, extrude, Outline, tube } from '../../engine/api/shapes/index.ts';
import { part, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, bar, curve, hoop, lathe, oval, trace, jewel } = miniature(g);
  base(85, F.walnut);
  lathe(F.velvetBlue, [[0, 19.6], [68, 19.6], [66, 21], [0, 21]]);
  // A compass rose inlaid under the crown.
  for (let i = 0; i < 16; i++) {
    const a = i*Math.PI/8;
    const ray = oval(i%2 ? F.brass : F.gold, [43*Math.sin(a), 21, 43*Math.cos(a)], 3, 1, i%2 ? 10 : 19, 0, 8);
    ray.rotation.y = a;
  }
  bar(F.steel, [0, 20, 0], [0, 216, 0], 10);
  hoop(F.brass, [0, 235, 0], 23, 6, true);
  hoop(F.gold, [0, 235, 4], 23, 2, true);
  lathe(F.gold, [[0, 201], [13, 201], [15, 205], [15, 211], [10, 215], [0, 215]]);
  bar(F.walnut, [-82, 179, 0], [82, 179, 0], 10);
  for (const s of [-1, 1]) {
    for (const x of [55, 73]) bar(F.gold, [s*x, 179, 0], [s*(x+5), 179, 0], 11);
    oval(F.brass, [s*82, 179, 0], 6, 10, 10);
    curve(F.steel, [[0, 36, 0], [s*32, 42, 0], [s*60, 55, 0], [s*79, 73, 0], [s*94, 104, 0]],
      [14, 12, 10, 9, 7]);
    // Forged spade with a raised ridge running from the arm to the point.
    const fluke = new Outline([[65, 97], [88, 94], [112, 85], [106, 139]]
      .map(([x, y]) => new Vec2(s*x, y)));
    part(g, extrude(fluke, { depth: 8, bevelEnabled: true, bevelThickness: 2, bevelSize: 2,
      bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -4).scale(.001, .001, .001), F.gold);
    curve(F.brass, [[s*90, 94, 6], [s*99, 112, 6], [s*106, 138, 6]], [3, 2.5, .5]);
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
  oval(F.brass, [0, 179, 9], 19, 19, 5);
  hoop(F.gold, [0, 179, 13], 16, 2, true);
  jewel(F.sapphire, [0, 179, 15], 11);
  for (const s of [-1, 1]) {
    bar(F.brass, [s*14, 179, 0], [s*23, 179, 0], 12);
    for (const x of [18, 58, 75]) oval(F.pewter, [s*x, 179, 11], 2.5);
    trace(F.brass, [[s*6, 36, 13], [s*32, 42, 13.4], [s*60, 55, 11.4], [s*79, 73, 10.4], [s*90, 96, 7]], 1.6);
  }
};
