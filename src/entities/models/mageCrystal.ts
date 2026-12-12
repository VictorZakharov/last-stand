// The gem and the two moving flights of splinters around it. Cut once per
// school, including the changes in value between facets, shared across heroes.
import { floats, Geometry } from '../../engine/api/index.ts';
import type { School } from '../../types';
import { TAU } from '../../util';

const cuts = new Map<School, Geometry[]>();

export function crystalCut(school: School): Geometry[] {
  const cached = cuts.get(school);
  if (cached) return cached;

  function cut(part: number) {
    const points: number[] = [], rgb: number[] = [], indices: number[] = [];
    // The little stones share the cut of the larger one. A star facet catches
    // light on alternate faces along the girdle, with a deeper colour below.
    function stone(a: number, offset: number, height: number, width: number, lean: number, lift: number, n: number) {
      const base = points.length / 3;
      const row = (level: number, radius: number, twist: number, light: number) => {
        for (let i = 0; i < (radius ? n : 1); i++) {
          const angle = a + TAU * (i + twist) / n;
          const d = offset + lean * level;
          points.push(d * Math.sin(a) + width * radius * Math.sin(angle), lift + height * level,
            d * Math.cos(a) + width * radius * Math.cos(angle));
          const value = light * (i % 2 ? 0.52 : 1);
          rgb.push(value, value, value * (level < 0 ? 1.6 : 1));
        }
      };
      row(-1, 0, 0, 0.28);
      row(-0.28, 0.76, 0, 0.24);
      row(0.08, 1, 0.5, 1.45);
      row(school === 'healing' ? 0.65 : 0.43, school === 'arcane' ? 0.52 : 0.75, 0, 0.6);
      row(1, 0, 0, 1.7);
      for (let i = 0; i < n; i++) {
        const p = base + 1 + i, q = base + 1 + (i + 1) % n;
        indices.push(base, q, p, p + 2 * n, q + 2 * n, base + 3 * n + 1);
        for (const j of [0, n]) indices.push(p + j, q + j, p + n + j, p + n + j, q + j, q + n + j);
      }
    }
    if (!part) {
      switch (school) {
        case 'arcane': stone(0, 0, 0.148, 0.078, 0, 0, 6); break;
        case 'fire':
          stone(0, 0, 0.145, 0.059, 0.032, 0, 5);
          for (let i = 0; i < 3; i++) stone(i * TAU / 3, 0.048, 0.087, 0.026, 0.024, -0.018, 4);
          break;
        case 'lightning':
          for (const a of [0, Math.PI]) stone(a, 0.035, 0.122, 0.04, 0.032, 0.027 * Math.cos(a), 4);
          break;
        case 'healing':
          stone(0, 0, 0.116, 0.053, 0, 0.02, 7);
          for (let i = 0; i < 5; i++) stone(i * TAU / 5, 0.04, 0.08, 0.027, 0.032, -0.056, 4);
          break;
      }
    } else {
      const count = school === 'fire' ? 3 : school === 'healing' ? 4 : 2;
      for (let i = 0; i < count; i++) {
        const a = TAU * i / count;
        // Keep every facet between radii 89 and 107 mm. Even the widest
        // petals stop inside 83 mm. The mounts spin on the staff axis.
        stone(a, 0.098, school === 'lightning' ? 0.032 : 0.024,
          0.009, 0, part === 1 ? 0.038 : -0.038, 3);
      }
    }
    const g = new Geometry();
    g.setAttribute('position', floats(points, 3));
    g.setAttribute('color', floats(rgb, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    g.userData.shared = true;
    return g;
  }
  const result = [cut(0), cut(1), cut(2)];
  cuts.set(school, result);
  return result;
}
