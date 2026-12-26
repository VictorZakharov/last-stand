// Cut the two workers' clothes on the same rig. Only the boots and shirt pattern are shared.
import { DoubleSide, Vec3, mergeGeometries, type Material, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { createKit } from '../../core/materials';
import { cloth, felt, oiled, leather, wool, pbrMaterialMaps } from '../../core/textures';
import { joint, part, type Joints } from './rig';
import type { Head } from './head';
import { cord, rowsSurface, sleeve } from './merchant';
import { gardenDress } from './gardenDress';

const V = (x: number, y: number, z: number) => new Vec3(x, y, z);
const ring = (r: number, y: number, thick: number, deep = 1) =>
  shapes.torus(r, thick, 6, 36).rotateX(Math.PI / 2).scale(1, 1, deep).translate(0, y, 0);
const sides = [-1, 1];
type Kit = ReturnType<typeof createKit>;

export function* workWear(j: Joints, head: Head, kit: Kit, skin: Material, her: boolean) {
  const fabric = (color: number, weave = cloth, roughness = 0.91) =>
    kit.std({ color, roughness, ...pbrMaterialMaps(weave(), 1, 0.52) });
  const hide = fabric(0x502c1e, leather, 0.68), cognac = fabric(0xa86535, oiled, 0.67);
  const shirt = fabric(her ? 0xffe7bf : 0x7799a5, wool);
  const vest = her ? fabric(0x236654, felt) : cognac;
  const edge = her ? fabric(0x143d38, wool) : hide;
  const ribbon = fabric(0xa2341d, wool), flax = fabric(0xe8b566);
  const brass = kit.std({ color: 0xd59942, roughness: 0.45, metalness: 0.65 });
  const hose = fabric(0x473d33, wool);
  const straw = fabric(0xefbc66);
  const crown = her ? straw : fabric(0x654435, felt);
  crown.side = DoubleSide;
  if (her) {
    const hair = fabric(0x692910, felt);
    const tie = joint(head.group);
    tie.position.copy(head.surface(Math.PI, 0.18, 17));
    tie.position.y -= 0.049;
    part(shapes.sphere(1, 20, 12).scale(0.068, 0.061, 0.063), hair, tie);
    part(mergeGeometries(Array.from({ length: 8 }, (_, i) =>
      shapes.torus(0.056, 0.008, 6, 16).rotateY(i * Math.PI / 8))), hair, tie);
    part(shapes.torus(0.054, 0.009, 8, 24), ribbon, tie, 0, 0, -0.027);
  }
  const hat = joint(head.group);
  hat.name = her ? 'straw hat' : 'wool cap';
  hat.position.copy(head.surface(0, 0.6, 6));
  hat.position.z = 0;
  if (her) {
    const brim = (r: number) => Array.from({ length: 41 }, (_, i) => {
      const a = Math.PI * i / 20, flare = (r - 0.115) / 0.105;
      return V(Math.sin(a) * r, -0.016 + flare * (0.012 * Math.sin(a * 3) - 0.011 + 0.017 * Math.cos(a)), 1.07 * r * Math.cos(a));
    });
    const braid = Array.from({ length: 12 }, (_, k) => brim(0.115 + k * 0.009));
    const top = rowsSurface([...braid].reverse(), 3);
    part(mergeGeometries([top, rowsSurface(braid, 3).translate(0, -0.003, 0),
      sleeve([[0.121, -0.022], [0.116, 0.041], [0.097, 0.08], [0.061, 0.092], [0, 0.096]], 0.03, 3).scale(1, 1, 1.12)]), crown, hat);
    part(mergeGeometries(braid.map((pts, i) => cord(pts.slice(0, -1), i === 11 ? 0.004 : 0.0014, true, 40))), flax, hat);
    part(sleeve([[0.124, -0.015], [0.123, 0.008], [0.12, 0.019]], 0.03, 4).scale(1, 1, 1.12), ribbon, hat);
    const sprig = joint(hat, 0.101, 0.014, 0.088);
    sprig.rotation.y = 0.76;
    const leaves: Geometry[] = [], petals: Geometry[] = [], hearts: Geometry[] = [];
    for (let i = 0; i < 3; i++) {
      const x = i * 0.032 - 0.032, y = i === 1 ? 0.012 : -0.008;
      leaves.push(shapes.sphere(1, 8, 5).scale(0.009, 0.038, 0.005).rotateZ(i - 1.35).translate(x, 0.023, -0.006));
      for (let k = 0; k < 7; k++) petals.push(shapes.sphere(1, 8, 5).scale(0.006, 0.012, 0.004)
        .translate(0, 0.011, 0).rotateZ(2 * Math.PI * k / 7).translate(x, y, 0));
      hearts.push(shapes.sphere(0.009, 8, 6).translate(x, y, 0.004));
    }
    part(mergeGeometries(leaves), vest, sprig);
    part(mergeGeometries(petals), shirt, sprig);
    part(mergeGeometries(hearts), brass, sprig);
  } else {
    // A low, soft cap, its crown pulled out over the turned-up peak.
    part(sleeve([[0.109, -0.018], [0.124, 0.01], [0.144, 0.021], [0.148, 0.042], [0.125, 0.067],
      [0.083, 0.087], [0, 0.094]], 0.09, 5).scale(1, 1, 1.13).rotateX(0.16).translate(-0.006, 0, 0.009), crown, hat);
    part(sleeve([[0.115, -0.022], [0.118, -0.011], [0.12, 0.012]], 0.04, 7).scale(1, 1, 1.12), hide, hat);
    part(shapes.sphere(1, 24, 8).scale(0.103, 0.009, 0.067).rotateX(0.11), cognac, hat, 0, -0.019, 0.104);
    part(mergeGeometries([ring(0.117, -0.018, 0.002, 1.12), shapes.sphere(0.01, 8, 6).translate(-0.006, 0.092, 0.024)]), cognac, hat);
  }
  yield;
  const waist = her ? 0.162 : 0.191, w = her ? 0.192 : 0.226, d = her ? 0.149 : 0.159;
  part(sleeve([[waist + 0.02, -0.062], [waist, 0.05], [waist + 0.012, 0.13], [w, 0.26]], 0.04, 4)
    .scale(1, 1, 0.72), vest, j.spine);
  // The shirt shows between the open panels. Carry the bound edges and fastenings on the same section as the panel.
  const cut = [
    [-0.101, waist + 0.016, d - 0.018, 0.028], [-0.044, w - 0.008, d - 0.009, 0.028],
    [0.043, w, d, 0.033], [0.108, w + 0.01, d + 0.008, her ? 0.045 : 0.034],
    [0.155, w + 0.014, d + 0.003, her ? 0.096 : 0.055], [0.198, w, d - 0.017, her ? 0.12 : 0.079],
    [0.229, w - 0.036, 0.104, 0.098], [0.248, 0.103, 0.075, 0.063],
  ];
  const row = ([y, radius, depth, gap]: number[], under: boolean) => Array.from({ length: 37 }, (_, k) => {
    const open = under ? 0 : Math.asin(gap / radius);
    const a = open + (2 * Math.PI - 2 * open) * k / 36;
    const f = 1 + 0.014 * Math.sin(7 * a + y * 9) + 0.008 * Math.cos(13 * a - y * 21);
    return V(Math.sin(a) * radius * f, y, Math.cos(a) * depth * f).multiplyScalar(under ? 0.945 : 1);
  });
  const panels = cut.map(r => row(r, false));
  part(rowsSurface(cut.map(r => row(r, true)), 2.8), shirt, j.chest);
  part(rowsSurface(panels, 2.2), vest, j.chest);
  const borders = [0, 36].map(i => panels.map(r => r[i]));
  part(mergeGeometries(borders.map(pts => cord(pts, 0.011, false, 22))), edge, j.chest);
  part(mergeGeometries(borders.map(pts => cord(pts, 0.0024, false, 22).translate(0, 0, 0.01))), flax, j.chest);
  const studs: Geometry[] = [], strings: Geometry[] = [];
  for (let k = 0; k < 5; k++) {
    const z = d - 0.011 + k * 0.006, x = 0.032 + k * 0.003, y = k * 0.044 - 0.082;
    if (her) {
      for (const s of sides) {
        studs.push(shapes.torus(0.006, 0.0025, 5, 10).translate(s * x, y, z));
        if (k < 4) strings.push(cord([V(s * x, y, z), V(0, y + 0.022, z + 0.007), V(-s * (x + 0.003), y + 0.044, z + 0.006)], 0.003, false, 5));
      }
    } else if (k % 2 === 0) {
      studs.push(shapes.sphere(1, 10, 6).scale(0.008, 0.021, 0.008).rotateZ(-0.26).translate(x, y, z + 0.006));
      strings.push(cord([V(-x, y, z), V(x, y + 0.009, z + 0.005), V(x + 0.014, y, z), V(x, y - 0.009, z), V(-x, y, z)], 0.004, false, 12));
    }
  }
  part(mergeGeometries(strings), flax, j.chest);
  part(mergeGeometries(studs), brass, j.chest);
  part(sleeve([[0.115, -0.021], [0.092, 0.007], [0.069, 0.026], [0.054, 0.024]], 0.15, 3), shirt, j.neck);
  if (her) {
    part(cord([V(-0.08, 0.24, 0.048), V(-0.064, 0.195, 0.117), V(0, 0.164, 0.148),
      V(0.064, 0.195, 0.117), V(0.08, 0.24, 0.048)], 0.0028, false, 18), brass, j.chest);
    part(shapes.sphere(1, 10, 8).scale(0.01, 0.015, 0.005), brass, j.chest, 0, 0.158, 0.149);
  } else {
    const kerchief = [V(-0.108, 0.224, 0.067), V(-0.075, 0.21, 0.119), V(0.014, 0.17, 0.155),
      V(0.082, 0.205, 0.108), V(0.105, 0.222, 0.07)];
    part(mergeGeometries([cord(kerchief, 0.022, false, 18), cord(kerchief, 0.016, false, 18).translate(0, 0.028, -0.014),
      shapes.sphere(0.026, 10, 8).translate(0.042, 0.184, 0.165),
      shapes.sphere(1, 12, 6).scale(0.023, 0.06, 0.012).rotateZ(0.45).translate(0.074, 0.146, 0.163)]), ribbon, j.chest);
  }
  yield;
  const drape = her ? gardenDress(j, kit) : undefined;
  if (!her) {
    part(sleeve([[0.22, -0.086], [0.224, -0.008], [0.202, 0.094]], 0.05, 3).scale(1, 1, 0.68), vest, j.hips);
    part(sleeve([[0.215, 0.027], [0.207, 0.065], [0.204, 0.096]], 0.02, 4).scale(1, 1, 0.77), hide, j.hips);
    part(shapes.roundedBox(0.08, 0.057, 0.018, 2, 0.008), brass, j.hips, 0, 0.064, 0.164);
    part(shapes.roundedBox(0.06, 0.037, 0.019, 2, 0.004), hide, j.hips, 0, 0.064, 0.166);
    const pouch = joint(j.hips, -0.218, -0.012, 0.058);
    pouch.rotation.y = -1.16;
    part(sleeve([[0, -0.088], [0.06, -0.08], [0.079, -0.051], [0.077, 0.003], [0.05, 0.047], [0.061, 0.067]], 0.16, 2).scale(1, 1, 0.72), hide, pouch);
    part(mergeGeometries([ring(0.058, 0.04, 0.005, 0.74), ring(0.056, 0.05, 0.005, 0.74)]), flax, pouch);
    const coil = joint(j.hips, 0.229, -0.046, 0.041);
    coil.rotation.y = 1.28;
    part(mergeGeometries(Array.from({ length: 4 }, (_, i) => shapes.torus(0.062 + 0.004 * i, 0.006, 6, 25)
      .scale(1, 1.4, 1).rotateZ(i * 0.064).translate(0, 0, i * 0.008))), flax, coil);
    part(shapes.roundedBox(0.036, 0.094, 0.054, 2, 0.009), hide, coil, 0, 0.094, 0.01);
    part(shapes.sphere(0.009, 8, 5), brass, coil, 0, 0.073, 0.039);
  } else {
    part(sleeve([[0.209, 0.012], [0.208, 0.026], [0.199, 0.044], [0.196, 0.06], [0.184, 0.096], [0.181, 0.11]],
      0.045, 3).scale(1, 1, 0.84), ribbon, j.hips);
    part(mergeGeometries(sides.map(s => shapes.torus(0.036, 0.014, 6, 18).scale(1.42, 0.73, 1)
      .rotateZ(s * 0.33).translate(s * 0.048, 0.052, -0.162))), ribbon, j.hips);
  }
  yield;
  for (const side of ['L', 'R'] as const) {
    const shoulder = j[`shoulder${side}`], elbow = j[`elbow${side}`], s = side === 'R' ? -1 : 1;
    const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
    const size = her ? 0.9 : 1;
    part(sleeve([[0.054, -0.285], [0.07, -0.254], [0.08, -0.213], [0.071, -0.188], [0.079, -0.17], [0.068, -0.135],
      [0.076, -0.089], [0.082, -0.029], [0.081, 0.013], [0.067, 0.045], [0.041, 0.064], [0, 0.074]],
      her ? 0.12 : 0.07, 4).scale(size, 1, size), shirt, shoulder);
    part(sleeve([[0.05, -0.282], [0.074, -0.274], [0.076, -0.26], [0.072, -0.252], [0.08, -0.241],
      [0.079, -0.226], [0.07, -0.222]], 0.055, 4).scale(size, 1, size), her ? shirt : fabric(0x95abb1, wool), shoulder);
    part(mergeGeometries([ring(0.076 * size, -0.263, 0.0025), ring(0.078 * size, -0.238, 0.0025)]), her ? ribbon : shirt, shoulder);
    part(shapes.capsule(0.05 * size, 0.066, 5, 14), skin, elbow, 0, 0.01);
    part(sleeve([[0.029, -0.303], [0.032, -0.258], [0.036, -0.216], [0.048, -0.14], [0.056, -0.08], [0.051, 0]],
      0.02, 2).scale(size, 1, size), skin, elbow);
    part(shapes.sphere(0.035, 12, 8), skin, j[`hand${side}`]);
    part(ring(0.037 * size, -0.223, 0.005), her ? brass : hide, elbow);
    part(sleeve([[0.07, -0.48], [0.084, -0.407], [0.078, -0.36], [0.097, -0.228], [0.103, -0.1], [0.088, 0.048]], 0.07, 8), hose, thigh);
    part(shapes.capsule(0.073, 0.11, 6, 16), hose, knee, 0, -0.046);
    part(sleeve([[0.054, -0.455], [0.061, -0.378], [0.056, -0.35], [0.066, -0.327], [0.059, -0.282],
      [0.075, -0.198], [0.083, -0.122], [0.081, -0.092]], 0.044, 6), hide, knee);
    part(mergeGeometries([sleeve([[0.081, -0.151], [0.087, -0.134], [0.086, -0.104], [0.074, -0.099]], 0.04, 7),
      sleeve([[0.064, -0.379], [0.064, -0.352]], 0.02, 8)]), cognac, knee);
    part(shapes.roundedBox(0.009, 0.024, 0.037, 1, 0.003), brass, knee, s * 0.084, -0.124, 0.01);
    part(shapes.sphere(1, 20, 10).scale(0.067, 0.052, 0.132), hide, ankle, 0, -0.008, 0.056);
    part(shapes.sphere(1, 16, 10).scale(0.063, 0.074, 0.088), hide, ankle, 0, 0.012, 0.014);
    part(shapes.roundedBox(0.137, 0.031, 0.259, 4, 0.015), hose, ankle, 0, -0.048, 0.056);
    yield;
  }
  return { hat, drape, hide };
}
