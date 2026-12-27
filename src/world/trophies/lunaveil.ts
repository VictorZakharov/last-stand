// A gold and enamel moth on a velvet jeweller's stand. Keep the boss's full model in its lazy chunk.
import { LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { part, type TrophyModel } from '../trophyKit';

export const model: TrophyModel = (g, def) => {
  const gold = new LitMaterial({ color: def.trim, roughness: 0.31, metalness: 0.6 });
  const night = new LitMaterial({ color: 0x181028, roughness: 0.87 });
  const teal = new LitMaterial({ color: def.colour, roughness: 0.28 });
  const violet = new LitMaterial({ color: 0x8646ad, roughness: 0.32 });
  const amber = new LitMaterial({ color: 0xdc6810, emissive: 0x9c4006, roughness: 0.17 });
  const jewel = (a: number, b: number, c: number) => shapes.sphere(1, 16, 10).scale(a, b, c);
  part(g, shapes.cylinder(0.103, 0.122, 0.036, 24), night, [0, 0.018, 0]);
  part(g, shapes.cylinder(0.107, 0.112, 0.008, 24), gold, [0, 0.031, 0]);
  part(g, shapes.cylinder(0.009, 0.017, 0.207, 12), gold, [0, 0.139, 0]);
  for (const side of [-1, 1]) {
    for (const upper of [true, false]) {
      const x = side * (upper ? 0.116 : 0.082), y = upper ? 0.306 : 0.201;
      const length = upper ? 0.14 : 0.107, angle = side * (upper ? 0.57 : -0.78);
      part(g, jewel(length, 0.055, 0.017), gold, [x, y, 0.017], [0, 0, angle]);
      part(g, jewel(length - 0.009, 0.048, 0.018), upper ? teal : violet, [x, y, 0.023], [0, 0, angle]);
      part(g, jewel(0.029, 0.029, 0.009), gold, [x, y, 0.041]);
      part(g, jewel(0.02, 0.02, 0.008), night, [x, y, 0.046]);
    }
    part(g, shapes.cylinder(0.003, 0.006, 0.11, 8), gold, [side * 0.023, 0.341, 0.046], [0, 0, -side * 0.41]);
  }
  part(g, jewel(0.036, 0.104, 0.037), gold, [0, 0.239, 0.039]);
  part(g, jewel(0.029, 0.061, 0.024), amber, [0, 0.253, 0.065]);
};
