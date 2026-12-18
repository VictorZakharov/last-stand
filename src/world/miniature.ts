// Tabletop miniatures. Dimensions and lathe profiles in millimetres, angles in radians.
// Each part is built at its final size so the room can merge it by material.
import { Node, Vec3, type Material } from '../engine/api/index.ts';
import { sphere } from '../engine/api/shapes/index.ts';
import { painted, shaped, type Rgb } from './decorCarve';
import { fineMats, setStone, line, part, ring, slab, swept, turned } from './decorKit';

type Point = [number, number, number];
const metres = ([x, y, z]: Point): Point => [x / 1000, y / 1000, z / 1000];

export function miniature(g: Node) {
  const F = fineMats();
  function oval(m: Material, p: Point, x: number, y = x, z = x, tilt = 0, segments = 14) {
    return part(g, sphere(1, segments, Math.ceil(segments * .7)).scale(x / 1000, y / 1000, z / 1000), m, metres(p), [0, 0, tilt]);
  }
  function lathe(m: Material, profile: [number, number][], p: Point = [0, 0, 0], sides = 32) {
    return part(g, turned(profile.map(([r, y]) => [r / 1000, y / 1000]), sides), m, metres(p));
  }
  function hoop(m: Material, p: Point, radius: number, wire: number, upright = false) {
    return ring(g, radius / 1000, wire / 1000, m, metres(p), [upright ? Math.PI / 2 : 0, 0]);
  }
  function bar(m: Material, a: Point, b: Point, r: number) {
    return line(g, metres(a), metres(b), r / 1000, m, 8);
  }
  function curve(m: Material, path: Point[], radii: number[]) {
    swept(g, path.map(metres), radii.map(r => r / 1000), m);
  }
  function block(m: Material, p: Point, w: number, h: number, d: number) {
    return slab(g, w / 1000, h / 1000, d / 1000, metres(p), m);
  }
  // Cut and colour a unit sphere in its own coordinates, then mount it at p.
  function carve(p: Point, form: (v: Vec3) => void, paint: (v: Vec3) => Rgb, segments = 16) {
    const shell = shaped(sphere(1, segments, Math.ceil(segments * .75)), form);
    return part(g, painted(shell, paint).scale(.001, .001, .001), F.paintedGloss, metres(p));
  }
  function jewel(m: Material, p: Point, r: number, normal: Point = [0, 0, 1]) {
    setStone(g, r / 1000, new Vec3(...metres(p)), new Vec3(...normal), m, F.gold);
  }
  function trace(m: Material, path: Point[], r = 1) {
    for (let i = 1; i < path.length; i++) line(g, metres(path[i-1]), metres(path[i]), r / 1000, m);
  }
  // Turned display foot with recessed gilt stringing, 20 mm high.
  function base(radius: number, wood = F.rosewood) {
    lathe(wood, [[0, 0], [radius - 3, 0], [radius, 3], [radius, 7], [radius - 6, 11],
      [radius - 6, 16], [radius - 9, 20], [0, 20]]);
    hoop(F.brass, [0, 12, 0], radius - 5, 1.6);
    hoop(F.gold, [0, 20, 0], radius - 14, 1);
    lathe(F.bronze, [[radius-6, 13], [radius-5, 13], [radius-5, 16], [radius-6, 17]]);
    for (let i = 0; i < 24; i++) {
      const a = i*Math.PI/12, r = radius-5;
      oval(F.gold, [r*Math.sin(a), 15, r*Math.cos(a)], 1.8, 1.8, 1.8, 0, 6);
    }
  }
  return { F, oval, lathe, hoop, bar, curve, block, base, carve, jewel, trace };
}
