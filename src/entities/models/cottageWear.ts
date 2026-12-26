import { LitMaterial, Node, Vec3, mergeGeometries, type Geometry, type Material } from '../../engine/api/index.ts';
import * as shape from '../../engine/api/shapes/index.ts';
import { cloth, leather, pbrMaterialMaps, wool } from '../../core/textures';
import { PEOPLE } from '../../data/neighbours';
import type { Resident } from '../../data/neighbourTalk';
import { sleeve, rowsSurface } from './merchant';
import { lathe, taperTube } from './shapes';
import { part, type Joints } from './rig';
import { weaving } from './cottageCloth';

const weave = (color: number, recipe = wool) =>
  new LitMaterial({ color, ...pbrMaterialMaps(recipe(), 1.6, 0.75), roughness: 0.88 });
const ring = (radius: number, width: number) => shape.torus(radius, width, 6, 28).rotateX(Math.PI / 2);
const puff = (w: number, h: number, d: number) => shape.sphere(1, 18, 12).scale(w, h, d);

// Tailored cloth, not a straight sleeve. Vary the section around the limb and fold it
// at the crook and stitched bands, keeping the seam coincident at the back.
function fold(rows: [number, number][], side: number, width: number, front: number) {
  const geo = lathe(rows, 28), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i), a = Math.atan2(x, z);
    const f = 1 + 0.034 * Math.sin(11 * a + y * side * 9) + 0.018 * Math.cos(7 * a - 13 * y);
    p.setXYZ(i, width * x * f, y + 0.003 * Math.sin(3 * a + y * 34), z * front * f);
  }
  geo.computeVertexNormals();
  return geo;
}

// Fit the welt and leather to the same last. The narrow heel opens into
// the ball of the foot and the toe box curves a little towards the big toe.
function shoe(side: number) {
  const rows = (profile: number[][]) => rowsSurface(profile.map(([y, w, length, centre]) =>
    Array.from({ length: 29 }, (_, i) => {
      const a = Math.PI * i / 14, t = Math.cos(a);
      const z = centre + length * t, toe = Math.max(0, t);
      const x = w * Math.sin(a) * (1 + 0.21 * t + 0.26 * t * t) - side * 0.011 * toe * toe;
      return new Vec3(x, y + 0.009 * toe ** 4, z);
    })), 2);
  return mergeGeometries([
    rows([[-0.082, 0, 0, 0.049], [-0.082, 0.067, 0.123, 0.049], [-0.079, 0.071, 0.128, 0.049],
      [-0.064, 0.072, 0.13, 0.049], [-0.06, 0.068, 0.128, 0.049]]),
    rows([[-0.064, 0.068, 0.126, 0.049], [-0.037, 0.068, 0.126, 0.049], [-0.014, 0.066, 0.119, 0.045],
      [0.004, 0.061, 0.089, 0.021], [0.041, 0.058, 0.065, 0.002], [0.065, 0.053, 0.059, 0]]),
  ]);
}

// Fitted waistcoat, facings and a small piece of the trade kept on the belt.
export function clothing(j: Joints, id: Resident) {
  const look = PEOPLE[id], { chest, spine, hips } = j;
  const child = look.cut === 'child', man = look.cut === 'man';
  const clothCoat = weave(look.coat), trim = weave(look.edge, cloth), linen = weave(look.shirt, cloth);
  const boots = weave(id === 'bram' || id === 'pip' ? 0x75442d : 0x45261b, leather), hose = weave(look.pants);
  const brass = new LitMaterial({ color: 0xe2ad56, roughness: 0.38, metalness: 0.67 });
  const patterned = new LitMaterial({ ...pbrMaterialMaps(wool(), [3, 1], 0.63), map: weaving(id), roughness: 0.84 });
  const style = {
    fenn: [0.202, 0.16, 0.054, 0.062], ena: [0.191, 0.155, 0.027, 0.12],
    mara: [0.198, 0.159, 0.024, 0.064], pip: [0.181, 0.146, 0.046, 0.076],
    nessa: [0.197, 0.154, 0, 0.073], bram: [0.23, 0.168, 0.037, 0.092],
    orrin: [0.236, 0.175, 0.011, 0.054], lark: [0.171, 0.141, 0.027, 0.115],
  }[id];
  const [wide, depth, slit, opening] = style;
  const waist = wide * (child ? 0.895 : man ? 0.859 : 0.828);
  const leatherWork = id === 'bram' || id === 'nessa';
  const sash = id === 'mara' || id === 'ena' || id === 'lark';
  const long = !man && id !== 'pip' || id === 'fenn';
  const belt = sash ? trim : boots;
  const profile = [
    [-0.208, waist + 0.004, depth - 0.015, 0.003],
    [-0.122, waist + 0.007, depth - 0.009, slit],
    [-0.064, wide * 0.9, depth - 0.012, slit],
    [0.036, wide, depth + 0.004, slit],
    [0.089, wide + 0.006, depth + 0.012, slit + opening * 0.08],
    [0.141, wide, depth + 0.002, opening * 0.618],
    [0.187, wide, depth - 0.01, opening],
    [0.224, wide * 0.84, 0.119, opening * 0.9],
    [0.248, 0.117, 0.087, 0.054], [0.26, 0.073, 0.065, 0.028],
  ];
  function wrap(rows: number[][], at: Node, mat: Material, under = false) {
    const grid = rows.map(([y, w, d, gap], k) => Array.from({ length: 41 }, (_, i) => {
      const angle = under ? 0 : Math.asin(gap / w);
      const a = angle + i / 40 * (Math.PI * 2 - 2 * angle);
      const ease = 1 + 0.018 * Math.cos(13 * a + 1.3 * k) + 0.013 * Math.sin(8 * a - y * 7);
      const f = under ? ease * 0.926 : ease;
      return new Vec3(Math.sin(a) * w * f, y, Math.cos(a) * d * f);
    }));
    const g = rowsSurface(grid, 2.6);
    if (mat === patterned) {
      const uv = g.attributes.uv;
      for (let n = 0; n < uv.count; n++) uv.setXY(n, (n % 41) / 40, Math.floor(n / 41) / (rows.length - 1));
    }
    part(g, mat, at);
    return grid;
  }
  // The lower coat rides with the pelvis. Its opening follows the same two edges as the front.
  if (!long) {
    const hem = id === 'orrin' ? -0.214 : id === 'pip' ? -0.143 : -0.13;
    wrap([[hem, wide + 0.043, depth + 0.038, 0.049], [hem * 0.67, wide + 0.035, depth + 0.032, 0.02],
      [0, wide + 0.014, depth + 0.019, 0.003], [0.104, waist, depth - 0.018, 0]], hips, patterned);
    part(sleeve([[wide + 0.022, hem + 0.019], [wide, 0.008], [waist, 0.09]], 0.035, 3).scale(1, 1, 0.74), clothCoat, hips);
  }
  part(sleeve([[waist + 0.007, -0.065], [waist, 0.021], [waist * 0.84, 0.083], [waist * 0.77, 0.145]], 0.04, 2)
    .scale(1, 1, (depth - 0.021) / waist), clothCoat, spine);
  wrap(profile, chest, linen, true);
  const coat = id === 'bram' ? weave(0x793e26, leather) : id === 'nessa' ? clothCoat : patterned;
  const panel = wrap(profile, chest, coat);
  const edges: Geometry[] = [], studs: Geometry[] = [], fastening: Geometry[] = [];
  for (const end of [0, 40]) {
    const edge = panel.map(row => row[end]);
    edges.push(taperTube(edge, () => 0.009, 20));
    studs.push(taperTube(edge, () => 0.0021, 20, 5).translate(0, 0, 0.009));
  }
  const laced = id === 'ena' || id === 'mara' || id === 'lark';
  for (let row = 0; row < 5; row++) {
    const y = -0.075 + 0.039 * row, z = depth + 0.011 + 0.013 * Math.sin(row * 0.69) - (4 - row) * 0.004;
    const w = slit + 0.011 + (row === 4 ? opening * 0.062 : 0);
    if (laced) {
      for (const s of [-1, 1]) {
        studs.push(shape.torus(0.006, 0.0027, 5, 9).translate(s * w, y, z));
        if (row < 4) fastening.push(taperTube([new Vec3(s * w, y, z), new Vec3(0, y + 0.018, z + 0.005),
          new Vec3(-s * w, y + 0.039, z + 0.002)], () => 0.0035, 6, 5));
      }
    } else if (id !== 'nessa' && row % 2 === 0) {
      fastening.push(shape.roundedBox(w * 2.6, 0.022, 0.01, 2, 0.004).translate(0, y, z));
      studs.push(puff(0.008, 0.016, 0.008).rotateZ(0.19).translate(-w * 0.92, y, z + 0.009));
    }
  }
  part(mergeGeometries(edges), id === 'fenn' ? boots : trim, chest);
  part(mergeGeometries(studs), brass, chest);
  if (fastening.length) part(mergeGeometries(fastening), laced ? trim : boots, chest);
  // Square-cut leather apron with a stitched return at the top, hung from two brass rings.
  if (id === 'nessa' || id === 'fenn') {
    const apron = weave(id === 'nessa' ? 0x9e5335 : 0x694022, leather);
    const rows = profile.slice(0, 6).map(([y, , d], k) => Array.from({ length: 17 }, (_, i) => {
      const u = (i - 8) / 8;
      return new Vec3(u * (0.142 - k * 0.008), y, d + 0.023 - 0.027 * u * u);
    }));
    part(rowsSurface(rows, 3), apron, chest);
    const edge = rows[5];
    part(taperTube(edge, () => 0.005), trim, chest);
    for (const s of [-1, 1]) {
      part(shape.torus(0.014, 0.0036, 5, 14), brass, chest, s * 0.091, 0.14, depth + 0.012);
      part(taperTube([new Vec3(s * 0.091, 0.146, depth + 0.013), new Vec3(s * 0.132, 0.225, 0.095),
        new Vec3(s * 0.132, 0.251, 0.01), new Vec3(s * 0.126, 0.213, -0.097), new Vec3(s * 0.072, 0.049, -depth - 0.015)],
      () => 0.0125, 16), apron, chest);
    }
  }
  // Different collar constructions change the silhouette from behind too.
  if (id === 'mara' || id === 'orrin' || id === 'pip' || id === 'fenn') {
    const shawl = id === 'mara', deep = shawl || id === 'orrin';
    const fall = deep ? 0.109 : 0.054;
    const cape = [0, 0.12, 0.54, 0.8, 1].map(t => Array.from({ length: 49 }, (_, i) => {
      const a = i * Math.PI / 24, v = Math.cos(a), radial = 1 - t;
      const w = 0.088 + (wide - 0.075 + (deep ? 0.06 : 0)) * radial;
      return new Vec3(Math.sin(a) * w, 0.285 - radial * (0.081 + fall * Math.abs(v) ** 4) + 0.005 * Math.cos(9 * a),
        v * (0.079 + (depth - 0.043) * radial + 0.032 * Math.sin(Math.PI * t)));
    }));
    const wrap = rowsSurface(cape, 2.1);
    part(wrap, shawl ? weave(0xa73b38) : id === 'pip' ? weave(0xc85032) : trim, chest);
    part(taperTube(cape[0], () => 0.006, 50), shawl ? trim : boots, chest);
    part(taperTube(cape[1], () => 0.0028, 50), linen, chest);
    const pin = cape[1][4];
    part(puff(0.024, 0.026, 0.009), brass, chest, pin.x, pin.y, pin.z + 0.005);
    part(puff(0.015, 0.016, 0.007), clothCoat, chest, pin.x, pin.y, pin.z + 0.011);
  } else {
    part(sleeve([[0.111, -0.02], [0.092, 0.012], [0.061, 0.026]], 0.056, 4), linen, j.neck);
    const jewel = id === 'nessa' ? weave(0x50bec0) : trim;
    const chain = [new Vec3(-0.083, 0.244, 0.087), new Vec3(-0.06, 0.205, 0.135),
      new Vec3(0, 0.165, depth + 0.015), new Vec3(0.06, 0.205, 0.135), new Vec3(0.083, 0.244, 0.087)];
    part(taperTube(chain, () => 0.003, 15), brass, chest);
    part(puff(0.017, 0.023, 0.006), brass, chest, 0, 0.149, depth + 0.019);
    part(puff(0.012, 0.016, 0.007), jewel, chest, 0, 0.149, depth + 0.023);
  }
  const radius = waist + (long ? 0.031 : 0.039);
  part(sleeve([[radius, 0.014], [radius + 0.004, 0.029], [radius, 0.075], [radius - 0.015, 0.109]], 0.025, 5)
    .scale(1, 1, 0.87), belt, hips);
  if (sash) {
    const knot = id === 'mara' ? 1 : -1;
    for (const s of [-1, 1]) {
      part(shape.torus(0.029, 0.011, 6, 16).scale(1.31, 0.72, 1).rotateZ(0.42 * s), belt, hips,
        0.114 * knot + s * 0.034, 0.05, radius * 0.736 - s * knot * 0.02);
    }
  } else {
    part(shape.roundedBox(0.076, 0.049, 0.016, 2, 0.005), brass, hips, 0, 0.057, radius * 0.88);
    part(shape.roundedBox(0.055, 0.034, 0.018, 2, 0.005), boots, hips, 0, 0.057, radius * 0.891);
    part(shape.box(0.035, 0.006, 0.009), brass, hips, 0.011, 0.057, radius * 0.946);
  }
  const purse = new Node();
  hips.add(purse);
  purse.position.set(-radius * 0.734, 0.009, radius * 0.619);
  purse.rotation.y = -0.759;
  const satchel = id === 'mara' || id === 'pip';
  part(shape.roundedBox(0.117, 0.12, 0.06, 3, 0.022), boots, purse);
  part(shape.roundedBox(0.121, 0.069, 0.018, 3, 0.009), satchel ? clothCoat : boots, purse, 0, 0.034, 0.032);
  part(puff(0.01, 0.01, 0.005), brass, purse, 0, 0.012, 0.043);
  if (satchel || leatherWork) {
    for (const i of [-1, 0, 1]) {
      const t = leatherWork ? 0.063 : 0.043;
      part(shape.cylinder(0.006, 0.006, t, 7).rotateZ(-0.24 * i), boots, purse, i * 0.028, 0.066 + t / 2, 0);
      if (satchel) part(shape.cylinder(0.013, 0.014, 0.031, 10).rotateZ(-0.24 * i), [trim, linen, clothCoat][i + 1],
        purse, i * 0.028, 0.084, 0);
    }
  }
  for (const s of [-1, 1]) {
    const [arm, elbow, thigh, knee, foot] = s > 0
      ? [j.shoulderL, j.elbowL, j.thighL, j.kneeL, j.ankleL] : [j.shoulderR, j.elbowR, j.thighR, j.kneeR, j.ankleR];
    const cuff = id === 'orrin' ? 1.025 : man ? 0.91 : child ? 0.761 : 0.806;
    const blouse = id === 'pip' || id === 'orrin' ? clothCoat : linen;
    part(fold([[0.026, -0.324], [0.057, -0.3], [0.062, -0.275], [0.068, -0.266], [0.062, -0.25],
      [0.076, -0.214], [0.072, -0.196], [0.082, -0.164], [0.082, -0.136],
      [0.096, -0.119], [0.088, -0.108], [0.099, -0.079], [0.1, -0.05], [0.093, -0.009],
      [0.061, 0.037], [0.024, 0.052], [0.001, 0.054]], s, cuff, cuff * 1.11), blouse, arm);
    if (id === 'bram' || id === 'mara' || id === 'lark') {
      part(sleeve([[0.093, -0.143], [0.106, -0.119], [0.113, -0.078], [0.112, -0.033],
        [0.108, 0.012], [0.063, 0.055], [0, 0.066]], 0.052, 7).scale(cuff, 1, cuff * 1.11), clothCoat, arm);
    }
    for (const y of [-0.165, -0.14]) part(ring(0.083 * cuff, 0.005).scale(1, 1, 1.11), trim, arm, 0, y, 0);
    const braid = Array.from({ length: 32 }, (_, n) => {
      const a = n * Math.PI / 16;
      return shape.box(0.019, 0.004, 0.003).rotateZ(n % 2 ? 0.68 : -0.68).rotateY(a)
        .translate(0.084 * Math.sin(a), -0.153, 0.084 * Math.cos(a));
    });
    part(mergeGeometries(braid).scale(cuff, 1, cuff * 1.11), clothCoat, arm);
    part(fold([[0.038, -0.275], [0.047, -0.215], [0.062, -0.171], [0.058, -0.153], [0.065, -0.126],
      [0.071, -0.082], [0.068, -0.048], [0.074, -0.04], [0.063, -0.016], [0.057, 0.012], [0.01, 0.046]], s, cuff, cuff * 1.04), blouse, elbow);
    if (leatherWork || id === 'orrin') {
      part(sleeve([[0.049, -0.256], [0.068, -0.182], [0.083, -0.101], [0.076, -0.085]], 0.04, 4)
        .scale(cuff, 1, cuff), boots, elbow);
      for (const y of [-0.19, -0.112]) part(ring((0.089 + y * 0.074) * cuff, 0.004), trim, elbow, 0, y);
    }
    part(lathe([[0.045, -0.27], [0.051, -0.263], [0.06, -0.216], [0.049, -0.21]]).scale(cuff, 1, cuff), clothCoat, elbow);
    part(ring(0.057 * cuff, 0.004), trim, elbow, 0, -0.217, 0);
    part(fold([[0.042, -0.492], [0.078, -0.443], [0.072, -0.407], [0.082, -0.391], [0.076, -0.379],
      [0.089, -0.324], [0.102, -0.223], [0.109, -0.139], [0.108, -0.044], [0.098, 0.05]], s,
      look.cut === 'man' ? 0.923 : 0.798, 0.99), hose, thigh);
    part(puff(0.073, 0.079, 0.079), hose, knee);
    part(fold([[0.05, -0.46], [0.062, -0.413], [0.053, -0.383], [0.057, -0.364], [0.052, -0.343],
      [0.066, -0.246], [0.076, -0.174], [0.076, -0.094], [0.063, -0.068], [0.062, 0]], s, 0.94, 1.06), boots, knee);
    for (const y of [-0.115, -0.084, -0.371]) part(ring(y < -0.3 ? 0.059 : 0.078, 0.007), boots, knee, 0, y, 0);
    const laces = [];
    for (let row = 0; row < 5; row++) for (const direction of [-1, 1]) {
      laces.push(shape.box(0.064, 0.005, 0.005).rotateZ(0.51 * direction)
        .translate(0, -0.162 - row * 0.039, 0.076 - row * 0.0034 + direction * 0.001));
    }
    if (man || id === 'pip') part(mergeGeometries(laces), id === 'pip' ? trim : boots, knee);
    else {
      for (const y of [-0.168, -0.315]) {
        part(ring(y < -0.25 ? 0.062 : 0.078, 0.009), boots, knee, 0, y);
        part(shape.roundedBox(0.012, 0.026, 0.031, 1, 0.004), brass, knee, (y < -0.25 ? 0.061 : 0.076) * s, y);
      }
    }
    part(shoe(s), boots, foot);
  }
  if (child) j.head.scale.set(1.265, 1.139, 1.191);
  else if (!man) j.head.scale.set(1.051, 1.035, 1.042);
  return { brass, boots, linen, trim, clothCoat };
}
