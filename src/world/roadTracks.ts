// A disturbed strip of forest floor. Every mark shares one opaque mesh, including
// the scraps and bones. Sample in road coordinates, even at the edges of the prints.
import { Color, DoubleSide, floats, Geometry, LitMaterial, Mesh, Node } from '../engine/api/index.ts';
import { mulberry, TAU } from '../util';

interface Point { x: number; z: number }
type Section = [along: number, radius: number, bend?: number];

export function roadTracks(points: Point[], floor: (x: number, z: number) => number, kind: 'wolf' | 'traveller'): Node {
  const node = new Node(), wolf = kind === 'wolf';
  node.name = wolf ? 'Wolf spoor' : 'A limping trail';
  if (points.length < 2) return node;
  const rng = mulberry(wolf ? 4801 : 8273);
  const xyz: number[] = [], rgb: number[] = [], faces: number[] = [];
  const tint = new Color();
  // Work in the frame of one step, with +v pointing to the next one.
  let x = 0, z = 0, cos = 1, sin = 0;
  function face(a: Point, b: Point, t: number, turn: number) {
    x = a.x + (b.x - a.x) * t;
    z = a.z + (b.z - a.z) * t;
    const yaw = Math.atan2(b.x - a.x, b.z - a.z) + turn;
    cos = Math.cos(yaw);
    sin = Math.sin(yaw);
  }
  function vertex(u: number, v: number, h: number, color: number, light = 1) {
    const px = x + cos * u + sin * v, pz = z - sin * u + cos * v;
    xyz.push(px, floor(px, pz) + h, pz);
    tint.setHex(color);
    rgb.push(tint.r * light, tint.g * light, tint.b * light);
    return xyz.length / 3 - 1;
  }

  // A dark hollow with a ragged, lighter lip where the soil was pushed out.
  function print(u: number, v: number, w: number, l: number, lean = 0) {
    const c = vertex(u, v, 0.006, 0x281e16);
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9, r = 0.86 + rng() * 0.24;
      vertex(u + (Math.sin(a) * w + lean * Math.cos(a)) * r, v + Math.cos(a) * l * r,
        0.009, 0x59402a, 0.68 + rng() * 0.58);
      faces.push(c, c + 1 + i, c + 1 + (i + 1) % 9);
    }
  }
  function paw(u: number) {
    print(u, -0.035, 0.05, 0.04);
    for (const toe of [-2, -1, 1, 2]) {
      const inner = Math.abs(toe) === 1;
      const across = u + Math.sign(toe) * (inner ? 0.022 : 0.061);
      const along = inner ? 0.049 : 0.015;
      print(across, along, 0.019, 0.028, toe * 0.004);
      const nail = vertex(across - 0.006, along + 0.031, 0.008, 0x36291e);
      vertex(across + toe * 0.006, along + 0.055, 0.008, 0x685139);
      vertex(across + 0.006, along + 0.031, 0.008, 0x36291e);
      faces.push(nail, nail + 1, nail + 2);
    }
  }
  function boot(u: number, drag: boolean) {
    print(u, 0.058, 0.063, 0.087, u * 0.1);
    print(u, -0.087, 0.047, 0.046);
    if (drag) {
      print(u - 0.023, -0.198, 0.013, 0.068, -0.012);
      print(u + 0.012, -0.214, 0.009, 0.09, -0.017);
    }
  }

  // Cross sections arc from ground to ground so the bark and bone sit in the litter.
  function stem(u: number, v: number, yaw: number, color: number, sections: Section[]) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (const [i, [d, r, bend = 0]] of sections.entries()) {
      for (let j = 0; j < 5; j++) {
        const a = (j - 2) * Math.PI / 4;
        const side = bend + r * Math.sin(a);
        const k = vertex(u + c * side + s * d, v - s * side + c * d,
          1.65 * r * Math.cos(a), color, 0.5 + 0.48 * Math.cos(a));
        if (i && j) faces.push(k - 6, k - 1, k, k - 6, k, k - 5);
      }
    }
  }
  function litter(u: number) {
    // A fork snapped across the tread, with the tips of the grass folded over.
    stem(u, 0, 0.79, 0x684427, [[-0.16, 0.012], [0, 0.019], [0.19, 0.01, 0.012]]);
    stem(u, 0, -0.32, 0x885d36, [[0, 0.013], [0.12, 0.005]]);
    for (let i = 0; i < 8; i++) {
      const a = u + (rng() - 0.5) * 0.29, b = rng() * 0.27 - 0.11;
      const length = 0.08 + rng() * 0.16, bend = 0.21 - rng() * 0.42;
      const color = rng() < 0.45 ? 0x989140 : 0xb38948;
      const k = vertex(a, b, 0, 0x493518);
      vertex(a + bend * 0.4 - 0.012, b + length * 0.38, 0.032, color);
      vertex(a + bend * 0.4 + 0.012, b + length * 0.38, 0.046, color);
      vertex(a + bend, b + length, 0.011, color);
      faces.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  // A torn strip of the traveller's cloak, a narrow woven border along one edge.
  function scrap(u: number, width: number) {
    for (let i = 0; i <= 10; i++) {
      const bend = 0.07 * Math.sin(i * 0.48), fold = 0.016 * (1 - Math.cos(i * 1.85));
      for (const [j, f] of [0, 0.13, 0.21, 0.64, 1].entries()) {
        const torn = i === 10 ? 0.052 * rng() : i === 0 ? -0.041 * rng() : 0;
        const k = vertex(u + bend + width * f, 0.037 * i + torn,
          0.008 + fold * Math.sin(f * Math.PI), j === 1 ? 0xeab663 : 0x97332a, 0.69 + rng() * 0.38);
        if (i && j) faces.push(k - 6, k - 1, k, k - 6, k, k - 5);
      }
    }
  }

  // Carry the stride through each bend. A wolf's hind paws land near the foreprints.
  // The traveller takes a shorter step on the sore side, dragging that heel.
  let next = 0.12, step = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    while (next < distance) {
      const side = step % 2 ? 1 : -1;
      face(a, b, next / distance, side * (wolf ? 0.04 : 0.14) + 0.17 * (rng() - 0.5));
      const across = side * ((wolf ? 0.045 : 0.09) + rng() * 0.037);
      if (wolf) paw(across);
      else boot(across, side < 0);
      if (step % 3 === 1) litter(-side * (0.28 + rng() * 0.16));
      if (!wolf && step === 3) scrap(0.38, 0.12);
      next += (wolf ? 0.38 : side < 0 ? 0.46 : 0.34) + rng() * 0.098;
      step++;
    }
    next -= distance;
  }
  face(points[points.length - 2], points[points.length - 1], 1, 0);
  litter(-0.76);
  if (wolf) {
    // One old gnawed shank and the ribs left in the moss beside it.
    stem(-0.68, -0.39, -0.73, 0xd3be91,
      [[-0.18, 0.027], [-0.15, 0.042], [-0.09, 0.017], [0.09, 0.016, 0.012], [0.16, 0.032], [0.2, 0.023]]);
    for (let i = 0; i < 4; i++) {
      stem(0.53 + i * 0.087, -0.26 + i * 0.021, -0.38, 0xbfa879,
        [[-0.12, 0.017], [-0.01, 0.014, 0.037], [0.064, 0.012, 0.031], [0.19 - i * 0.024, 0.006, -0.018]]);
    }
  } else scrap(-0.56, 0.19);
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(xyz, 3));
  geometry.setAttribute('color', floats(rgb, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, new LitMaterial({ vertexColors: true, roughness: 1, side: DoubleSide }));
  mesh.receiveShadow = true;
  node.add(mesh);
  return node;
}
