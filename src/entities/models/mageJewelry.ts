// Match the silhouettes and fittings of the eight jewellery icons in ui/itemIcons.ts.
// Stones keep their material across tiers. ItemGlows supplies the rarity aura.
import { Outline, Vec2, Vec3, type Material, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { lerp, TAU } from '../../util';
import { belt, disc, gem, plate, taperTube, type SurfaceFn } from './armor';
import type { Hand } from './hands';
import { lathe, type Sculpt } from './shapes';
import { tunicFront } from './tunic';

interface Metals {
  gold: Material; amber: Material; steel: Material; silver: Material; stone: Material; crimson: Material; leather: Material;
}

function cut(points: [number, number][], depth: number, bevel: number) {
  const outline = new Outline(points.map(([x, y]) => new Vec2(x, y)));
  return shapes.extrude(outline, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel,
    bevelSegments: 1, curveSegments: 1 }).translate(0, 0, -depth / 2);
}

export function rings(s: Sculpt, left: Hand, mount: (base: string, parent: Node) => Node, m: Metals) {
  const finger = left.f[2], r = finger.r * 1.14;
  for (const base of ['Ring', 'Band', 'Signet', 'Loop']) {
    const node = mount(base, finger.j[0]);
    node.position.y = -finger.len[0] * 0.51;
    if (s.fitted(base, node, Object.values(m))) continue;
    const signet = base === 'Signet', band = base === 'Band';
    if (base === 'Loop') {
      for (const side of [-1, 1]) s.add(shapes.torus(r, 0.00135, 5, 16).rotateX(Math.PI / 2 + side * 0.16),
        side === 1 ? m.gold : m.silver, node);
      s.add(gem(0.004), m.stone, node, [0, 0, r + 0.002]);
      continue;
    }
    s.add(belt(r, r, 0, band ? 0.009 : 0.006, 0.0016, 0, 16), signet ? m.silver : m.gold, node);
    if (band) {
      s.add(shapes.torus(r + 0.0016, 0.00045, 4, 16).rotateX(Math.PI / 2), m.steel, node);
      for (const angle of [-1.2, -0.4, 0.4, 1.2]) s.add(shapes.octahedron(0.0027), m.stone, node,
        [(r + 0.002) * Math.sin(angle), 0, (r + 0.002) * Math.cos(angle)], [0, angle, 0]);
    } else {
      if (signet) {
        const face = cut([[-0.007, -0.004], [-0.005, -0.006], [0.005, -0.006], [0.007, -0.004],
          [0.007, 0.004], [0.005, 0.006], [-0.005, 0.006], [-0.007, 0.004]], 0.003, 0.0008);
        s.add(face, m.silver, node, [0, 0, r + 0.002]);
      } else s.add(disc(0.0053, 0.003, 8), m.gold, node, [0, 0, r + 0.002]);
      s.add(shapes.octahedron(0.0048), m.stone, node, [0, 0, r + 0.004], [0, 0, 0], [1, signet ? 1 : 1.4, 0.6]);
    }
  }
}

// From the opening between the two collar points, round the neck inside
// the collar. Match the base of the neck, which moves with the chest.
function atNeck(a: number, offset = 0) {
  return new Vec3(0.074 * Math.sin(a), 0.318 - 0.008 * Math.cos(a) + offset, 0.085 * Math.cos(a) - 0.013);
}

export function necklaces(s: Sculpt, chest: Node, mount: (base: string, parent: Node) => Node, m: Metals) {
  for (const base of ['Amulet', 'Pendant', 'Talisman', 'Choker']) {
    const node = mount(base, chest);
    if (s.fitted(base, node, Object.values(m))) continue;
    const cord = (points: Vec3[], radius: number, metal: Material) =>
      s.add(taperTube(points, () => radius, points.length - 1, 5), metal, node);
    if (base === 'Choker') {
      const band: SurfaceFn = (u, v, out) => out.copy(atNeck(u * TAU, (v - 0.5) * 0.021 + 0.01));
      s.add(plate(band, 28, 1, 0.002), m.crimson, node);
      cord(Array.from({ length: 29 }, (_, i) => atNeck(i * TAU / 28, 0.01)), 0.0016, m.gold);
      s.add(cut([[-0.014, 0.01], [0, -0.017], [0.014, 0.01]], 0.004, 0.0014), m.gold, node, [0, 0.31, 0.078]);
      s.add(gem(0.007), m.stone, node, [0, 0.313, 0.083]);
      continue;
    }
    const drop = base === 'Pendant', tablet = base === 'Talisman';
    const metal = tablet ? m.leather : drop ? m.silver : m.gold;
    const y = drop ? 0.078 : tablet ? 0.095 : 0.106;
    const bail = y + (drop ? 0.042 : tablet ? 0.038 : 0.033);
    const z = tunicFront(0, y, 0.03).z;
    // The central attachment carries the load. The chain spreads across the
    // chest, rising over the lapels before it turns back towards the nape.
    const angle = 0.84;
    for (const side of [-1, 1]) {
      const points = [new Vec3(0, bail, z)];
      for (let i = 1; i <= 12; i++) {
        const t = i / 12;
        const x = side * (0.042 * t + 0.009 * Math.sin(Math.PI * t));
        points.push(tunicFront(x, lerp(bail, 0.278, t), 0.027 - 0.003 * t ** 3));
      }
      points.push(new Vec3(side * 0.044, 0.29, 0.08), new Vec3(side * 0.047, 0.301, 0.061),
        new Vec3(side * 0.05, 0.308, 0.052));
      for (let i = 0; i <= 10; i++) points.push(atNeck(side * lerp(angle, Math.PI, i / 10)));
      cord(points, tablet ? 0.0033 : 0.0022, metal);
      if (!tablet) for (let k = 1; k < 13; k++) s.add(shapes.octahedron(0.0036), metal, node, points[k].toArray());
    }
    s.add(shapes.torus(0.006, 0.002, 5, 10), m.gold, node, [0, bail - 0.003, z]);
    if (tablet) {
      // Five unequal corners and the broken stroke of the Talisman's rune.
      s.add(cut([[-0.022, 0.029], [-0.027, -0.018], [0.004, -0.036], [0.03, -0.013],
        [0.022, 0.033]], 0.008, 0.0025), m.steel, node, [0, y, z]);
      const glyph = (x: number, h: number) => new Vec3(x * 0.00225, y + h * 0.00225, z + 0.007);
      const zig = [glyph(-3, 8), glyph(3, 4), glyph(-3, 0), glyph(3, -4)];
      for (let i = 1; i < zig.length; i++) cord([zig[i - 1], zig[i]], 0.0026, m.stone);
      cord([glyph(4, 8), glyph(4, -6)], 0.0026, m.stone);
    } else if (drop) {
      const pear = lathe([[0, -0.036], [0.012, -0.033], [0.022, -0.025], [0.026, -0.014],
        [0.025, -0.003], [0.02, 0.009], [0.007, 0.029], [0.002, 0.036]], 12);
      s.add(pear, m.amber, node, [0, y, z], [0, 0, 0], [1, 1, 0.56]);
      s.add(lathe([[0.006, -0.005], [0.009, 0.004], [0.003, 0.006]], 10), m.gold, node, [0, y + 0.033, z]);
    } else {
      s.add(disc(0.032, 0.008, 20), m.gold, node, [0, y, z]);
      s.add(shapes.torus(0.023, 0.0012, 4, 20), m.steel, node, [0, y, z + 0.004]);
      s.add(gem(0.015), m.stone, node, [0, y, z + 0.006]);
    }
  }
}
