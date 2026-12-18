import { painted, shaped } from '../decorCarve';
import { part, turned, type DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, base, block, oval, bar, trace, curve, lathe } = miniature(g);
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
  // The neck runs under a tapered fingerboard. Its high end sits just
  // behind the nut, leaving a clear run from the bridge to the pegbox.
  curve(F.walnut, [[0, 163, 9], [0, 182, 9], [0, 191, 13], [0, 230, 14], [0, 238, 11]], [12, 12, 10, 9, 10]);
  const board = shaped(turned([[0, 132], [14, 132], [9, 231], [0, 231]], 24), v => {
    v.z = 24 + v.z * .32;
  });
  part(g, board.scale(.001, .001, .001), F.ebony);
  block(F.ivory, [0, 230, 25], 19, 3, 8);

  // Open pegbox, swept back from the nut. Wind the outer strings onto
  // the nearest two shafts so the inner pair can pass between them.
  const front = (y: number) => 24 - (y - 232) * .4;
  const rake = -Math.atan(.4);
  block(F.leather, [0, 234, front(255)-13.5], 18, 42, 4).rotation.x = rake;
  for (const s of [-1, 1]) {
    block(F.walnut, [11*s, 230, front(255)-7], 6, 50, 14).rotation.x = rake;
    bar(F.sand, [11*s, 234, front(234)+.5], [11*s, 275, front(275)+.5], .85);
  }
  // A rolled scroll with a fluted centre and a spiral cut into each end.
  const scroll = lathe(F.walnut, [[0,-13], [6,-13], [8,-11], [10,-10], [12,-7],
    [12,-5], [10,0], [12,5], [12,7], [10,10], [8,11], [6,13], [0,13]], [0, 282, 3]);
  scroll.rotation.z = Math.PI/2;
  for (const s of [-1, 1]) {
    const spiral: [number, number, number][] = [];
    for (let i = 0; i <= 24; i++) {
      const a = i*Math.PI/9, r = 11 - i*.4;
      spiral.push([s*(10+i*.15), 282-r*Math.cos(a), 3+r*Math.sin(a)]);
    }
    trace(F.rosewood, spiral, 1.5);
    oval(F.brass, [14*s, 282, 3], 1, 2.6, 2.6);
  }

  // A maple bridge on two feet, and four fine tuners on the tailpiece.
  for (const s of [-1, 1]) {
    block(F.sand, [12*s, 99, 23], 8, 5, 10);
    bar(F.sand, [12*s, 101, 26], [7*s, 103, 34], 3);
  }
  curve(F.sand, [[-16, 103, 32], [0, 103, 36], [16, 103, 32]], [2, 3, 2]);
  curve(F.ebony, [[0, 28, 18], [0, 44, 24], [0, 65, 25], [0, 73, 25]], [3, 6, 11, 12]);
  bar(F.gold, [-10, 72, 32], [10, 72, 32], 1);
  oval(F.ebony, [-26, 48, 23], 19, 13, 6, -.4);
  for (let i = 0; i < 4; i++) {
    const s = i%2 ? 1 : -1, y = 239+i*9, z = front(y)-6;
    bar(F.ebony, [-16*s, y, z], [22*s, y, z], 2.5);
    bar(F.gold, [16*s, y, z], [18*s, y, z], 3.6);
    oval(F.ebony, [23*s, y, z], 6, 7, 4, s*.28);
    oval(F.brass, [24*s, y, z+3.6], 2, 2, 1);
    const x = s*(i < 2 ? 9 : 3);
    oval(F.gold, [x*.85, 68, 33], 1.9);
    trace(F.pearl, [[x*.85, 68, 33], [x, 103, 39-Math.abs(x)*.27],
      [x*.72, 232, 29], [x*.72, y, z+2]], .72);
  }
};
