// An enamel lantern small enough for a shelf.
import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, bar, curve, hoop } = miniature(g);
  lathe(F.bronze, [[0, 0], [71, 0], [75, 7], [69, 14], [43, 21], [44, 34], [63, 42], [0, 43]], [0, 0, 0], 6);
  lathe(F.amber, [[0, 42], [52, 42], [64, 155], [0, 155]], [0, 0, 0], 6);
  for (let i = 0; i < 6; i++) {
    const a = i*Math.PI/3;
    const at = (r: number, y: number): [number, number, number] => [r*Math.sin(a), y, r*Math.cos(a)];
    bar(F.ebony, at(54, 40), at(67, 159), 5);
    curve(F.gold, [at(54, 61), at(54, 77), at(61, 92)], [3, 4, 2]);
    oval(F.gold, at(86, 150), 5, 10, 5);
    bar(F.gold, at(86, 153), at(86, 167), 2);
    curve(F.gold, [at(87, 167), at(56, 178), at(21, 204), at(13, 211)], [2, 2, 2, 2]);
    const mid = a + Math.PI/6;
    const pane = (d: number, y: number): [number, number, number] => {
      const r = 47 + (y-42)*.095;
      return [r*Math.sin(mid)+d*Math.cos(mid), y, r*Math.cos(mid)-d*Math.sin(mid)];
    };
    for (const s of [-1, 1]) {
      bar(F.bronze, pane(0, 55), pane(s*19, 97), 2);
      bar(F.bronze, pane(s*19, 97), pane(0, 140), 2);
    }
    oval(F.garnet, pane(0, 97), 5, 10, 5);
  }
  lathe(F.jade, [[0, 156], [78, 156], [90, 167], [55, 178], [20, 204], [10, 215], [0, 215]], [0, 0, 0], 6);
  oval(F.brass, [0, 214, 0], 13);
  hoop(F.brass, [0, 241, 0], 22, 4, true);
};
