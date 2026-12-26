// Residents wear layered linen, wool and leather on the village rig. One head per person, built on first sight.
import { LitMaterial, Node, Vec2, Vec3, mergeGeometries, type Geometry, type Material } from '../engine/api/index.ts';
import { mulberry } from '../util';
import { speakingMouth } from '../entities/models/speakingMouth';
import { rowsSurface } from '../entities/models/merchant';
import * as shape from '../engine/api/shapes/index.ts';
import { createKit } from '../core/materials';
import { cloth, leather, pbrMaterialMaps, readyFace, wool } from '../core/textures';
import { PEOPLE, type ResidentLook } from '../data/neighbours';
import type { Resident } from '../data/neighbourTalk';
import { heroDetail } from '../entities/models/detail';
import { FolkGait } from '../entities/models/folkGait';
import { bare, buildHand, poseHand, preloadHands } from '../entities/models/hands';
import { buildNeck, hairCard, handSkin, headSteps, readyHead } from '../entities/models/head';
import { buildHumanoid, part, type Joints } from '../entities/models/rig';
import { lathe, stripRig, taperTube } from '../entities/models/shapes';
import { builtInSlices } from '../entities/models/steps';

const weave = (color: number, recipe = wool) =>
  new LitMaterial({ color, ...pbrMaterialMaps(recipe(), 1.6, 0.75), roughness: 0.88 });
const ring = (radius: number, width: number) => shape.torus(radius, width, 6, 28).rotateX(Math.PI / 2);
const puff = (w: number, h: number, d: number) => shape.sphere(1, 18, 12).scale(w, h, d);

/** Tapered locks on the same strand material as the face. The long part is attached at the
 * nape so looking round doesn't sweep half a metre of hair through a shoulder. */
function dressHair(id: Resident, j: Joints, material: Material, ribbon: Material) {
  const grown = PEOPLE[id].cut === 'woman', child = id === 'lark';
  const locks: Geometry[] = [], back: Geometry[] = [];
  const red = id === 'mara', loose = id === 'ena';
  const rand = mulberry(id.charCodeAt(0) * 317 + id.charCodeAt(1));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const u = i / 26, wave = 0.006 + rand() * 0.01;
      const wide = (0.012 + rand() * 0.021);
      const end = grown || child ? 0.012 - rand() * 0.074 : 0.074 + rand() * 0.036;
      const points = [new Vec3(side * 0.053, 0.211, 0.027 - u * 0.086),
        new Vec3(side * 0.095, 0.162, 0.049 - u * 0.131),
        new Vec3(side * (0.095 + wave), 0.096, 0.031 - u * 0.139),
        new Vec3(side * (0.084 + wave), end, 0.015 - 0.154 * u)];
      locks.push(hairCard(points, t => wide * (1 - 0.95 * t ** 3), new Vec3(0, 0.113, -0.03), 10, side * 0.53,
        t => (0.72 + 0.45 * u + 0.15 * Math.sin(13 * i)) * (0.84 + 0.24 * t)));
    }
  }
  part(mergeGeometries(locks), material, j.head);
  if (!grown && !child) return;
  // Loose waves, a tied fall and twin plaits. Alternate the over-under strands on the plaits.
  const length = loose ? 0.525 : red ? 0.427 : child ? 0.359 : 0.473;
  const braid = child || id === 'nessa';
  const bundles = braid ? [-1, 1] : [0];
  for (const s of bundles) {
    for (let i = 0; i < (braid ? 48 : 88); i++) {
      const v = rand() * 2 - 1, d = rand(), phase = i % 3 * Math.PI * 2 / 3, pts = [];
      const len = length * (0.81 + rand() * 0.21);
      for (let row = 0; row <= 18; row++) {
        const f = row / 18, y = 0.404 - f * len;
        const u = Math.min(1, f * 3.1), curl = Math.sin(f * 11 + v * 2);
        const x = braid ? s * (0.074 + 0.034 * u) + v * (0.065 - 0.044 * u) + 0.018 * Math.sin(phase + f * 26) :
          v * (loose ? 0.103 + 0.034 * u : 0.107 - 0.059 * u) + 0.017 * curl;
        const z = -0.103 - 0.084 * u - d * 0.04 + (braid ? 0.017 * Math.cos(phase + f * 26) : 0.014 * curl);
        pts.push(new Vec3(x, y, z));
      }
      back.push(hairCard(pts, t => (braid ? 0.024 : 0.038) * (1 - 0.96 * t ** 5),
        new Vec3(0, 0.23, 0), 21, v * 0.39, t => (0.65 + 0.6 * d) * (1 - 0.2 * t),
        (_, n) => n.set(v * 0.26, 0, -1).normalize()));
    }
    if (braid || red) {
      const y = braid ? 0.404 - length * 0.76 : 0.23;
      for (let i = 0; i < 3; i++) part(ring(braid ? 0.043 : 0.072, 0.006), ribbon, j.chest,
        0.108 * s, y - 0.009 * i, -0.202);
    }
  }
  const hair = part(mergeGeometries(back), material, j.chest);
  hair.name = 'long hair';
}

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

function clothing(j: Joints, look: ResidentLook) {
  const clothCoat = weave(look.coat), trim = weave(look.edge, cloth), linen = weave(look.shirt, cloth);
  const boots = weave(0x4a2d20, leather), hose = weave(look.pants);
  const brass = new LitMaterial({ color: 0xe4b25d, roughness: 0.36, metalness: 0.78 });
  const { chest, spine, hips, head } = j;
  const wide = look.cut === 'man' ? (look.hat === 'straw' ? 0.97 : 1.06) : look.cut === 'child' ? 0.81 : 0.88;
  // Tapered panels overlap at the bending joints. The under-tunic extends inside both.
  const panel = (at: Node, rows: [number, number][], mat: Material, depth = 0.77) =>
    part(lathe(rows, 32).scale(wide, 1, depth), mat, at);
  panel(hips, [[0.252, -0.108], [0.249, -0.09], [0.241, 0], [0.184, 0.095], [0.17, 0.14]], clothCoat, 0.79);
  panel(hips, [[0.252, -0.11], [0.256, -0.098], [0.251, -0.077]], trim, 0.79);
  panel(spine, [[0.19, -0.035], [0.176, 0.06], [0.174, 0.126], [0.189, 0.153], [0.184, 0.166],
    [0.203, 0.199], [0.208, 0.234], [0.187, 0.31]], clothCoat);
  panel(chest, [[0.187, -0.065], [0.208, -0.024], [0.22, 0.088], [0.21, 0.173], [0.157, 0.217], [0.082, 0.251]], clothCoat);
  panel(spine, [[0.195, 0.017], [0.201, 0.024], [0.195, 0.078], [0.192, 0.082]], boots);
  part(shape.torus(0.03, 0.006, 7, 18), brass, spine, 0, 0.05, 0.157);
  part(shape.cylinder(0.003, 0.003, 0.036, 7).rotateZ(1.5), brass, spine, 0.012, 0.05, 0.163);
  // A row of running stitches following the curved hem, not painted across the legs.
  const stitches = Array.from({ length: 76 }, (_, n) => {
    const a = n * Math.PI / 38;
    return shape.box(0.011, 0.003, 0.003).rotateY(a).translate(
      0.255 * wide * Math.sin(a), -0.089, 0.202 * Math.cos(a));
  });
  part(mergeGeometries(stitches), linen, hips);
  part(shape.roundedBox(0.116, 0.126, 0.069, 2, 0.024), boots, hips, -0.15, 0.014, 0.133);
  part(shape.roundedBox(0.12, 0.057, 0.018, 2, 0.008), trim, hips, -0.15, 0.042, 0.17);
  part(puff(0.01, 0.01, 0.005), brass, hips, -0.15, 0.027, 0.181);
  // A fitted front, including the curved side returns and overlapping waist tab. Follow
  // the same cross-sections as the torso so the corners never hang out in space.
  const bib = weave(look.apron ?? look.pants, look.hat === 'straw' ? leather : cloth);
  const facing = look.apron ? 0.68 : 0.43;
  const trimAt = (y: number) => y < 0.088 ? 0.208 + 0.012 * (y + 0.024) / 0.112
    : y < 0.173 ? 0.22 - (y - 0.088) * 0.118 : 0.21 - (y - 0.173) * 1.205;
  const at = (y: number, a: number, out = 0.005) =>
    new Vec3((trimAt(y) * wide + out) * Math.sin(a), y, (trimAt(y) * 0.77 + out) * Math.cos(a));
  const edges: Geometry[] = [], thread: Geometry[] = [];
  const rows = [-0.048, -0.024, 0.041, 0.088, 0.132, 0.173, 0.19, 0.206];
  const panelAt = (s: number) => rows.map(y => at(y, s * facing, 0.009));
  const front = shape.lathe(rows.map(y => new Vec2(trimAt(y) + 0.006, y)), 28, -facing, 2 * facing);
  part(front.scale(wide, 1, 0.77), bib, chest);
  for (const s of [-1, 1]) {
    edges.push(taperTube(panelAt(s), () => 0.005, 18, 6));
    for (let i = 0; i < 18; i++) {
      const y = -0.042 + 0.013 * i;
      const v = at(y, s * (facing - 0.055), 0.008);
      thread.push(shape.box(0.003, 0.008, 0.003).translate(v.x, y, v.z));
    }
    const strap = [at(0.107, s * (facing - 0.09), 0.012), new Vec3(0.121 * s, 0.18, 0.132),
      new Vec3(0.134 * s, 0.237, 0.057), new Vec3(0.141 * s, 0.237, -0.044),
      new Vec3(0.125 * s, 0.14, -0.143), new Vec3(0.024 * s, -0.032, -0.17)];
    part(taperTube(strap, () => 0.015, 18, 8).scale(1, 1, 0.99), bib, chest);
    const pin = strap[0];
    part(puff(0.013, 0.013, 0.012), brass, chest, pin.x, pin.y, pin.z + 0.006);
  }
  for (let i = 0; i < 5; i++) {
    const y = 0.01 + 0.026 * i, v = at(y, 0, 0.01);
    for (const s of [-1, 1]) {
      const p = at(y, s * 0.119, 0.013);
      part(puff(0.005, 0.005, 0.005), brass, chest, p.x, y, p.z);
      thread.push(shape.box(0.057, 0.004, 0.004).rotateZ(s * 0.43).translate(0, y + 0.012, v.z + 0.003));
    }
  }
  for (let row = 0; row < 2; row++) for (let i = -6; i <= 6; i++) {
    const a = i * 0.096, y = -0.058 + row * 0.015;
    thread.push(shape.box(0.014, 0.014, 0.003).rotateZ(Math.PI / 4).rotateY(a)
      .translate(0.231 * wide * Math.sin(a), y, 0.178 * Math.cos(a)));
  }
  part(mergeGeometries(edges), trim, chest);
  part(mergeGeometries(thread), linen, chest);
  // Soft neckerchief, gathered at the shoulder with two tapered ends.
  for (let i = 0; i < 3; i++) {
    part(ring(0.104 + i * 0.012, 0.018).scale(1.14, 1, 0.94).rotateX(0.27), i === 1 ? linen : trim,
      chest, 0, 0.242 - i * 0.014, 0);
  }
  for (let k = 0; k < 2; k++) {
    part(taperTube([new Vec3(0.077, 0.197, 0.126), new Vec3(0.082 + k * 0.026, 0.143, 0.162),
      new Vec3(0.093 + k * 0.026, 0.073 + k * 0.045, 0.151)], u => 0.017 * (1 - u * 0.62)), trim, chest);
  }
  part(puff(0.029, 0.03, 0.013), brass, chest, 0.072, 0.184, 0.12);
  for (const s of [-1, 1]) {
    const [arm, elbow, thigh, knee, foot] = s > 0
      ? [j.shoulderL, j.elbowL, j.thighL, j.kneeL, j.ankleL] : [j.shoulderR, j.elbowR, j.thighR, j.kneeR, j.ankleR];
    const cuff = look.cut === 'man' ? 0.935 : 0.747;
    part(fold([[0.026, -0.324], [0.057, -0.3], [0.062, -0.275], [0.068, -0.266], [0.062, -0.25],
      [0.076, -0.214], [0.072, -0.196], [0.082, -0.164], [0.082, -0.136],
      [0.096, -0.119], [0.088, -0.108], [0.099, -0.079], [0.1, -0.05], [0.093, -0.009],
      [0.061, 0.037], [0.024, 0.052], [0.001, 0.054]], s, cuff, cuff * 1.11), linen, arm);
    for (const y of [-0.165, -0.14]) part(ring(0.083 * cuff, 0.005).scale(1, 1, 1.11), trim, arm, 0, y, 0);
    const braid = Array.from({ length: 32 }, (_, n) => {
      const a = n * Math.PI / 16;
      return shape.box(0.019, 0.004, 0.003).rotateZ(n % 2 ? 0.68 : -0.68).rotateY(a)
        .translate(0.084 * Math.sin(a), -0.153, 0.084 * Math.cos(a));
    });
    part(mergeGeometries(braid).scale(cuff, 1, cuff * 1.11), clothCoat, arm);
    part(fold([[0.038, -0.275], [0.047, -0.215], [0.062, -0.171], [0.058, -0.153], [0.065, -0.126],
      [0.071, -0.082], [0.068, -0.048], [0.074, -0.04], [0.063, -0.016], [0.057, 0.012], [0.01, 0.046]], s, cuff, cuff * 1.04), linen, elbow);
    part(lathe([[0.045, -0.27], [0.051, -0.263], [0.06, -0.216], [0.049, -0.21]]).scale(cuff, 1, cuff), clothCoat, elbow);
    part(ring(0.057 * cuff, 0.004), trim, elbow, 0, -0.217, 0);
    part(fold([[0.042, -0.492], [0.078, -0.443], [0.072, -0.407], [0.082, -0.391], [0.076, -0.379],
      [0.089, -0.324], [0.102, -0.223], [0.109, -0.139], [0.108, -0.044], [0.098, 0.05]], s,
      look.cut === 'man' ? 0.923 : 0.798, 0.99), hose, thigh);
    part(puff(0.073, 0.079, 0.079), hose, knee);
    part(fold([[0.05, -0.46], [0.062, -0.413], [0.053, -0.383], [0.057, -0.364], [0.052, -0.343],
      [0.066, -0.246], [0.076, -0.174], [0.076, -0.094], [0.063, -0.068], [0.062, 0]], s, 0.94, 1.06), boots, knee);
    for (const y of [-0.115, -0.084, -0.371]) part(ring(y < -0.3 ? 0.059 : 0.078, 0.009), trim, knee, 0, y, 0);
    const laces = [];
    for (let row = 0; row < 5; row++) for (const direction of [-1, 1]) {
      laces.push(shape.box(0.064, 0.005, 0.005).rotateZ(0.51 * direction)
        .translate(0, -0.162 - row * 0.039, 0.076 - row * 0.0034 + direction * 0.001));
    }
    part(mergeGeometries(laces), linen, knee);
    part(puff(0.07, 0.056, 0.128), boots, foot, 0, -0.024, 0.056);
    part(puff(0.063, 0.077, 0.089).rotateX(-0.42), boots, foot, 0, -0.005, 0.012);
    part(shape.roundedBox(0.138, 0.021, 0.261, 3, 0.01), hose, foot, 0, -0.071, 0.054);
    part(shape.roundedBox(0.13, 0.014, 0.232, 3, 0.007), boots, foot, 0, -0.059, 0.049);
  }
  if (look.cut === 'child') head.scale.set(1.29, 1.16, 1.22);
  else if (look.cut === 'woman') head.scale.set(1.03, 1.02, 1.02);
  // The head joint is at chin height. The eyes are 114 mm above it and the crown is at 228 mm.
  const hat = look.hat;
  if (hat !== 'band' && look.cut !== 'woman') {
    const cap = hat === 'straw' ? clothCoat : trim;
    part(puff(0.114, 0.086, 0.135), cap, head, 0, 0.192, -0.031);
    if (hat === 'straw') part(puff(0.218, 0.012, 0.221), cap, head, 0, 0.171, -0.021);
    if (hat === 'hood') {
      part(puff(0.119, 0.141, 0.105), trim, head, 0, 0.103, -0.094);
      for (const s of [-1, 1]) {
        part(puff(0.034, 0.11, 0.083).rotateX(0.43), trim, head, s * 0.088, 0.094, -0.053);
      }
      part(puff(0.139, 0.064, 0.091), trim, chest, 0, 0.232, -0.099);
    }
  }
  const ribbon = hat === 'band' ? trim : clothCoat;
  for (const y of [0.169, 0.18]) part(ring(0.104, 0.009).scale(1, 1, 1.16), ribbon, head, 0, y, -0.023);
  part(puff(0.017, 0.018, 0.012), brass, head, -0.068, 0.175, 0.074);
  return { brass, boots, linen, trim };
}

function* make(id: Resident) {
  const look = PEOPLE[id], { spec, cut } = look;
  const kit = createKit(0xffc685);
  const skin = handSkin(kit, spec.who);
  const j = buildHumanoid({ skin }, {
    neckL: cut === 'child' ? 0.036 : cut === 'woman' ? 0.042 : 0.055,
    hipW: cut === 'child' ? 0.166 : cut === 'woman' ? 0.188 : 0.2,
    shoulderW: cut === 'man' ? (id === 'fenn' ? 0.21 : 0.231) : cut === 'child' ? 0.172 : 0.188
  });
  stripRig(j.root);
  const head = yield* headSteps(j.head, kit, spec.who, spec);
  if (head.crop) for (const locks of head.hair) locks.visible = false;
  buildNeck(j.neck, kit, spec.who, j.P.neckL, j.head);
  yield;
  const size = cut === 'man' ? 1.02 : 0.92;
  const left = buildHand(j.handL, 1, skin, skin, size, skin), right = buildHand(j.handR, -1, skin, skin, size, skin);
  for (const hand of [left, right]) {
    bare(hand, true);
    poseHand(hand, 0.43, 0.12);
  }
  yield;
  const mats = clothing(j, look);
  if (head.hair.length) dressHair(id, j, head.hair[head.hair.length - 1].material as Material, mats.trim);
  yield;
  j.root.name = 'resident ' + id;
  j.root.scale.setScalar(look.scale);
  const pail = new Node();
  j.root.add(pail);
  // Balanced around the grip. Wide coopered buckets, fluted pitcher pots, or smaller
  // enamel cans with a rolled lip. The water and the inner mouth share a radius.
  const [r, depth, base, glaze] = {
    fenn: [0.148, 0.264, 0.121, 0xa26735], ena: [0.137, 0.244, 0.095, 0x437b71],
    orrin: [0.157, 0.263, 0.129, 0x805032], lark: [0.121, 0.203, 0.105, 0xb44739],
    pip: [0.132, 0.196, 0.118, 0x40628c], mara: [0.143, 0.25, 0.121, 0x854559],
    nessa: [0.123, 0.254, 0.104, 0x348383], bram: [0.131, 0.232, 0.093, 0xb05729],
  }[id];
  const staves = id === 'fenn' || id === 'orrin', ceramic = id === 'nessa' || id === 'bram' || id === 'ena';
  const vessel = staves ? weave(glaze, leather) : new LitMaterial({ color: glaze, roughness: ceramic ? 0.24 : 0.47, metalness: ceramic ? 0 : 0.34 });
  const metal = new LitMaterial({ color: 0x625148, roughness: 0.43, metalness: 0.7 });
  const rim = -0.211, foot = rim - depth, bulge = ceramic ? r + 0.035 : (r + base) / 2;
  part(shape.cylinder(0.017, 0.017, r * 1.42, 16).rotateX(Math.PI / 2), mats.boots, pail);
  for (const s of [-1, 1]) {
    part(taperTube([new Vec3(0, 0, s * r * 0.63), new Vec3(0, -0.014, s * r),
      new Vec3(0, -0.074, s * (r + 0.019)), new Vec3(0, rim - 0.023, s * (r + 0.013))],
      () => 0.006, 16), metal, pail);
    part(puff(0.018, 0.018, 0.023), mats.brass, pail, 0, rim - 0.023, s * r);
    part(ring(0.017, 0.003).rotateX(Math.PI / 2), mats.brass, pail, 0, 0, s * r * 0.615);
  }
  const shapeRows: [number, number][] = [[0, foot], [base, foot], [base + 0.006, foot + 0.014],
    [bulge, foot + depth * 0.44], [ceramic ? r + 0.015 : r - 0.003, rim - 0.055],
    [r, rim - 0.03], [r + 0.003, rim], [r - 0.012, rim], [r - 0.014, rim - 0.057], [0, foot + 0.014]];
  part(lathe(shapeRows, staves ? 14 : 28), vessel, pail);
  for (const [radius, y] of [[r, rim], [r, rim - 0.033], [base + 0.009, foot + 0.016]]) {
    part(ring(radius, 0.007), staves ? metal : mats.brass, pail, 0, y, 0);
  }
  const details: Geometry[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    if (staves) details.push(shape.box(0.003, depth - 0.037, 0.004)
      .rotateX((r - base) / depth).translate(0, foot + depth / 2, bulge + 0.003).rotateY(a));
    else details.push(shape.box(0.047, 0.047, 0.004).rotateZ(0.785).translate(0, foot + depth * 0.44, bulge).rotateY(a));
    part(puff(0.005, 0.005, 0.005), mats.brass, pail, r * Math.sin(a), rim - 0.032, r * Math.cos(a));
  }
  part(mergeGeometries(details), staves ? mats.boots : mats.linen, pail);
  const water = part(shape.cylinder(r - 0.016, r - 0.016, 0.004, 28),
    new LitMaterial({ color: 0x76acb0, roughness: 0.17 }), pail, 0, rim - 0.046, 0);
  const bundle = new Node();
  j.root.add(bundle);
  part(shape.roundedBox(0.415, 0.233, 0.281, 4, 0.039), mats.linen, bundle);
  for (const s of [-1, 1]) {
    part(shape.roundedBox(0.027, 0.239, 0.284, 2, 0.009), mats.boots, bundle, s * 0.115, 0, 0);
  }
  part(shape.roundedBox(0.421, 0.026, 0.287, 2, 0.008), mats.trim, bundle);
  const note = part(shape.roundedBox(0.22, 0.012, 0.156, 2, 0.004), mats.linen, j.root);
  for (let n = 0; n < 5; n++) part(shape.box(0.15 - (n % 3) * 0.02, 0.002, 0.003), mats.boots, note, 0, 0.007, 0.04 - 0.017 * n);
  const pencil = part(shape.cylinder(0.004, 0.006, 0.169, 7), mats.boots, j.root);
  const rag = part(shape.roundedBox(0.146, 0.039, 0.116, 2, 0.016), mats.linen, j.root);
  part(shape.box(0.012, 0.04, 0.117), mats.trim, rag, 0.04, 0, 0);
  const gait = new FolkGait(j);
  const cup = new Node();
  j.root.add(cup);
  part(lathe([[0, 0], [0.057, 0], [0.058, 0.012], [0.063, 0.025], [0.059, 0.128],
    [0.061, 0.14], [0.052, 0.14], [0.05, 0.113], [0, 0.113]], 26), vessel, cup, 0.108, -0.07, 0);
  for (const y of [-0.056, 0.043, 0.068]) part(ring(0.06, 0.003), mats.brass, cup, 0.108, y, 0);
  part(shape.torus(0.036, 0.008, 8, 20).scale(1, 1.18, 1), vessel, cup, 0.036, 0, 0);
  part(shape.cylinder(0.05, 0.05, 0.003, 24), mats.boots, cup, 0.108, 0.045, 0);
  const stream = part(shape.cylinder(0.009, 0.014, 1, 9), new LitMaterial({ color: 0xa1d7db, roughness: 0.12 }), j.root);
  stream.castShadow = false;
  const cover = part(shape.roundedBox(0.889, 0.344, 1.53, 6, 0.166), mats.trim, j.root);
  // Drape over both edges of the mattress and fold the lined top back below the chin.
  for (const s of [-1, 1]) {
    part(shape.roundedBox(0.14, 0.302, 1.49, 4, 0.062), mats.trim, cover, s * 0.411, -0.11, 0);
  }
  part(shape.roundedBox(0.849, 0.113, 0.203, 5, 0.054), mats.linen, cover, 0, 0.134, 0.581);
  for (let i = -3; i <= 3; i++) {
    part(puff(0.062, 0.013, 0.54), mats.trim, cover, i * 0.093, 0.164, -0.098);
  }
  const spoon = part(shape.cylinder(0.009, 0.009, 0.25, 10), mats.boots, j.root);
  part(puff(0.025, 0.044, 0.014), mats.boots, spoon, 0, -0.139, 0);
  const say = speakingMouth(head, id, rowsSurface);
  const mouth = head.group.getObjectByName(id + ' mouth')!;
  return {
    id, j, head, mouth, gait, left, right, pail, water, stream, cover, rag, cup, spoon, bundle, note, pencil, say, last: new Vec3(),
    angle: 0, velocity: 0, pace: 0, gaze: 0, attention: 0, pitch: 0, lean: 0, turn: 0, armL: new Vec3(), armR: new Vec3()
  };
}

export type Neighbour = Awaited<ReturnType<typeof makeNeighbour>>;

export async function makeNeighbour(id: Resident) {
  const spec = PEOPLE[id].spec;
  await Promise.all([readyHead(spec, heroDetail()), readyFace(spec.who), preloadHands()]);
  return builtInSlices(make(id), () => new Promise<void>(resolve => requestAnimationFrame(() => resolve())), 5);
}
