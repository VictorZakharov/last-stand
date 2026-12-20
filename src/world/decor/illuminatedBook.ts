import { Node } from '../../engine/api/index.ts';
import type { DecorModel } from '../decorKit';
import { miniature } from '../miniature';

export const model: DecorModel = g => {
  const { F, block, bar } = miniature(g);
  block(F.walnut, [0, 0, 0], 200, 12, 96);
  block(F.brass, [0, 12, 0], 187, 4, 86);
  block(F.rosewood, [0, 16, 0], 170, 7, 76);
  bar(F.ebony, [0, 20, -20], [0, 125, -20], 15);
  bar(F.leather, [0, 21, 0], [0, 197, 0], 11);
  for (const y of [29, 60, 164, 194]) bar(F.gold, [0, y, 0], [0, y+4, 0], 12);
  // The ribbon falls from the gutter over the front lip of the lectern.
  block(F.velvetRed, [0, 19, 23], 10, 173, 4);
  block(F.gold, [0, 17, 24], 12, 5, 4);
  for (const s of [-1, 1]) {
    const leaf = new Node();
    leaf.rotation.y = -s * .19;
    g.add(leaf);
    const { block, oval, bar, trace, jewel } = miniature(leaf);
    // Slightly stepped gilt edges around the gathered leaves.
    block(F.velvetBlue, [s*63, 27, -4], 126, 169, 12);
    for (let i = 0; i < 4; i++) {
      block(i%2 ? F.sand : F.gold, [s*62, 31+i*.5, 3+5*i], 120-i, 160-i, 5);
    }
    block(F.parchment, [s*62, 33, 21], 115, 156, 1);
    for (const x of [15, 109]) bar(F.bronze, [s*x, 44, 22], [s*x, 179, 22], 1.3);
    for (const y of [44, 179]) bar(F.bronze, [s*15, y, 22], [s*109, y, 22], 1.3);
    // Rubric, short words of ink and an illuminated initial on each leaf.
    for (let i = 0; i < 13; i++) {
      const y = 166-9*i;
      const start = i < 5 ? 63 : 24;
      for (let x = start; x < 96;) {
        const n = Math.min(99-x, 7+Math.round(7*(1+Math.sin(i*37+x*4+s))));
        const ink = i%5 ? F.walnut : F.garnet;
        block(ink, [s*(x+n/2), y, 21.8], n, 1.2, 1);
        for (let k = 2; k < n; k += 4) {
          const height = 2 + Math.sin(i*9+x+k);
          bar(ink, [s*(x+k), y-1, 22], [s*(x+k)+1, y+height, 22], .62);
        }
        x += n+4;
      }
    }
    block(F.gold, [s*40, 126, 22], 36, 46, 2);
    block(s === 1 ? F.cobalt : F.garnet, [s*40, 129, 23], 31, 40, 2);
    if (s < 0) {
      trace(F.gold, [[-51, 136, 25], [-41, 163, 25], [-30, 136, 25]], 2);
      bar(F.ivory, [-47, 146, 25], [-36, 146, 25], 1.6);
      for (const x of [-51, -30]) bar(F.gold, [x-4, 136, 25], [x+4, 136, 25], 1.5);
    } else {
      for (let i = 0; i < 12; i++) {
        const a = i*Math.PI/6;
        bar(F.gold, [40, 149, 25], [40+13*Math.sin(a), 149+17*Math.cos(a), 25], 1);
      }
      jewel(F.amber, [40, 149, 26], 8);
    }
    block(F.brass, [s*76, 20, 21], 15, 18, 7);
    jewel(F.garnet, [s*76, 31, 25], 5);
    for (const y of [44, 179]) {
      for (const x of [15, 109]) {
        block(F.gold, [s*x, y-4, 22], 8, 8, 2);
        oval(F.garnet, [s*x, y, 23], 2.6);
      }
    }
    for (const x of [10, 114]) bar(F.gold, [s*x, 38, 22], [s*x, 185, 22], 1);
    // Alternating red and blue leaves along both edges of the illuminated border.
    for (const y of [44, 179]) for (let i = 0; i < 8; i++) {
      oval(i%2 ? F.cobalt : F.garnet, [s*(26+i*10), y, 23], 4, 1.7, 1.5, s*(i%2 ? .55 : -.55), 8);
    }
    for (let i = 0; i < 8; i++) {
      oval(i%2 ? F.cobalt : F.garnet, [s*109, 56+i*16, 23], 2.4, 4, 1.5, .45*s, 8);
    }
  }
};
