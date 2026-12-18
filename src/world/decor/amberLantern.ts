// An enamel lantern small enough for a shelf.
import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, oval, lathe, bar, curve, hoop, trace, jewel } = miniature(g);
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
    for (const s of [-1, 1]) {
      trace(F.bronze, [pane(s*28, 137), pane(s*14, 137), pane(s*14, 150), pane(s*23, 150), pane(s*23, 144)], 1.7);
      trace(F.bronze, [pane(s*23, 62), pane(s*12, 62), pane(s*12, 51), pane(s*18, 51)], 1.7);
      trace(F.brass, [pane(0, 72), pane(s*12, 97), pane(0, 122)], 1.4);
    }
    jewel(F.garnet, pane(0, 97), 7, [Math.sin(mid), 0, Math.cos(mid)]);
    oval(F.ruby, at(86, 137), 4, 8, 4, 0, 10);
    oval(F.brass, at(86, 130), 3, 3, 3, 0, 8);
  }
  lathe(F.jade, [[0, 156], [78, 156], [90, 167], [55, 178], [20, 204], [10, 215], [0, 215]], [0, 0, 0], 6);
  oval(F.brass, [0, 214, 0], 13);
  hoop(F.brass, [0, 241, 0], 22, 4, true);
  for (const [r, y] of [[72, 10], [44, 24], [62, 42], [79, 157], [89, 167], [54, 179], [24, 202]]) {
    lathe(F.brass, [[r-6, y-2], [r+2, y-2], [r+3, y], [r+2, y+2], [r-6, y+2]], [0, 0, 0], 6);
  }
  lathe(F.gold, [[0, 213], [17, 213], [16, 218], [8, 221], [0, 221]]);
};
