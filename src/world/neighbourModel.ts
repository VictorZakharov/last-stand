// Residents wear layered linen, wool and leather on the village rig. One head per person, built on first sight.
import { LitMaterial, Node, Vec3, mergeGeometries, type Material } from '../engine/api/index.ts';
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
import { buildNeck, handSkin, headSteps, readyHead } from '../entities/models/head';
import { buildHumanoid, part, type Joints } from '../entities/models/rig';
import { lathe, stripRig } from '../entities/models/shapes';
import { builtInSlices } from '../entities/models/steps';

const weave = (color: number, recipe = wool) =>
  new LitMaterial({ color, ...pbrMaterialMaps(recipe(), 1.6, 0.75), roughness: 0.88 });
const ring = (radius: number, width: number) => shape.torus(radius, width, 6, 28).rotateX(Math.PI / 2);
const puff = (w: number, h: number, d: number) => shape.sphere(1, 18, 12).scale(w, h, d);

function clothing(j: Joints, look: ResidentLook) {
  const clothCoat = weave(look.coat), trim = weave(look.edge, cloth), linen = weave(look.shirt, cloth);
  const boots = weave(0x4a2d20, leather), hose = weave(look.pants);
  const brass = new LitMaterial({ color: 0xe4b25d, roughness: 0.36, metalness: 0.78 });
  const { chest, spine, hips, head } = j;
  const wide = look.cut === 'man' ? 1.04 : look.cut === 'child' ? 0.88 : 0.95;
  // Tapered panels overlap at the bending joints. The under-tunic extends inside both.
  const panel = (at: Node, rows: [number, number][], mat: Material, depth = 0.77) =>
    part(lathe(rows, 32).scale(wide, 1, depth), mat, at);
  panel(hips, [[0.23, -0.108], [0.236, -0.09], [0.21, 0], [0.184, 0.095], [0.17, 0.14]], clothCoat);
  panel(hips, [[0.232, -0.11], [0.24, -0.098], [0.237, -0.077]], trim);
  panel(spine, [[0.19, -0.035], [0.183, 0.06], [0.194, 0.146], [0.21, 0.24], [0.187, 0.31]], clothCoat);
  panel(chest, [[0.187, -0.065], [0.208, -0.024], [0.22, 0.088], [0.21, 0.173], [0.157, 0.217], [0.082, 0.251]], clothCoat);
  panel(spine, [[0.195, 0.017], [0.201, 0.024], [0.195, 0.078], [0.192, 0.082]], boots);
  part(shape.torus(0.03, 0.006, 7, 18), brass, spine, 0, 0.05, 0.157);
  part(shape.cylinder(0.003, 0.003, 0.036, 7).rotateZ(1.5), brass, spine, 0.012, 0.05, 0.163);
  // A row of running stitches following the curved hem, not painted across the legs.
  const stitches = Array.from({ length: 76 }, (_, n) => {
    const a = n * Math.PI / 38;
    return shape.box(0.011, 0.003, 0.003).rotateY(a).translate(
      0.24 * wide * Math.sin(a), -0.089, 0.185 * Math.cos(a));
  });
  part(mergeGeometries(stitches), linen, hips);
  part(shape.roundedBox(0.116, 0.126, 0.069, 2, 0.024), boots, hips, -0.15, 0.014, 0.133);
  part(shape.roundedBox(0.12, 0.057, 0.018, 2, 0.008), trim, hips, -0.15, 0.042, 0.17);
  part(puff(0.01, 0.01, 0.005), brass, hips, -0.15, 0.027, 0.181);
  for (let n = 0; !look.apron && n < 5; n++) {
    const y = 0.012 + n * 0.033;
    part(puff(0.009, 0.009, 0.006), brass, chest, 0, y, 0.173 - Math.abs(y - 0.09) * 0.12);
  }
  if (look.apron) {
    const bib = weave(look.apron, look.hat === 'hood' ? cloth : leather);
    part(shape.roundedBox(0.242, 0.21, 0.023, 2, 0.01), bib, chest, 0, 0.033, 0.17);
    const binding = [];
    for (let i = 0; i < 15; i++) {
      for (const s of [-1, 1]) {
        binding.push(shape.box(0.002, 0.008, 0.002).translate(0.112 * s, -0.06 + i * 0.013, 0.182));
        binding.push(shape.box(0.009, 0.002, 0.002).translate(-0.105 + i * 0.015, 0.032 + s * 0.096, 0.182));
      }
    }
    part(mergeGeometries(binding), linen, chest);
    // Folded patch pocket and a brass fastening.
    part(shape.roundedBox(0.102, 0.074, 0.009, 2, 0.004), bib, chest, 0.04, -0.008, 0.186);
    part(shape.box(0.107, 0.013, 0.006), trim, chest, 0.04, 0.024, 0.191);
    part(puff(0.006, 0.006, 0.003), brass, chest, 0.04, 0.022, 0.195);
    for (const s of [-1, 1]) {
      part(shape.box(0.025, 0.19, 0.018).rotateX(-0.69), bib, chest, s * 0.107, 0.166, 0.125);
      part(puff(0.009, 0.009, 0.006), brass, chest, s * 0.105, 0.125, 0.184);
    }
  }
  for (let i = 0; i < 3; i++) {
    part(ring(0.106 + i * 0.012, 0.021).scale(1.1, 1, 0.94).rotateX(0.27), i === 1 ? linen : trim, chest, 0, 0.247 - i * 0.014, 0);
  }
  part(puff(0.029, 0.03, 0.013), brass, chest, 0.072, 0.184, 0.12);
  for (const s of [-1, 1]) {
    const [arm, elbow, thigh, knee, foot] = s > 0
      ? [j.shoulderL, j.elbowL, j.thighL, j.kneeL, j.ankleL] : [j.shoulderR, j.elbowR, j.thighR, j.kneeR, j.ankleR];
    part(lathe([[0.052, -0.325], [0.073, -0.287], [0.075, -0.24], [0.083, -0.15], [0.094, -0.036], [0.091, 0.012], [0.063, 0.056], [0.001, 0.069]]), linen, arm);
    for (const y of [-0.165, -0.14]) part(ring(0.083, 0.007), trim, arm, 0, y, 0);
    const braid = Array.from({ length: 32 }, (_, n) => {
      const a = n * Math.PI / 16;
      return shape.box(0.019, 0.004, 0.003).rotateZ(n % 2 ? 0.68 : -0.68).rotateY(a)
        .translate(0.084 * Math.sin(a), -0.153, 0.084 * Math.cos(a));
    });
    part(mergeGeometries(braid), clothCoat, arm);
    part(lathe([[0.041, -0.277], [0.064, -0.207], [0.06, -0.166], [0.075, -0.077], [0.071, 0], [0.055, 0.038], [0.001, 0.06]]), linen, elbow);
    part(lathe([[0.048, -0.27], [0.056, -0.263], [0.067, -0.216], [0.059, -0.21]]), clothCoat, elbow);
    part(ring(0.064, 0.005), trim, elbow, 0, -0.217, 0);
    part(lathe([[0.059, -0.492], [0.083, -0.43], [0.091, -0.3], [0.1, -0.156], [0.106, -0.053], [0.096, 0.05]]), hose, thigh);
    part(puff(0.082, 0.085, 0.087), hose, knee);
    part(lathe([[0.05, -0.466], [0.059, -0.365], [0.072, -0.222], [0.075, -0.09], [0.076, 0]]), boots, knee);
    for (const y of [-0.115, -0.084, -0.371]) part(ring(y < -0.3 ? 0.059 : 0.078, 0.009), trim, knee, 0, y, 0);
    const laces = [];
    for (let row = 0; row < 5; row++) for (const direction of [-1, 1]) {
      laces.push(shape.box(0.064, 0.005, 0.005).rotateZ(0.51 * direction)
        .translate(0, -0.162 - row * 0.039, 0.076 - row * 0.0034 + direction * 0.001));
    }
    part(mergeGeometries(laces), linen, knee);
    part(shape.roundedBox(0.146, 0.116, 0.266, 3, 0.05), boots, foot, 0, -0.012, 0.053);
    part(shape.roundedBox(0.149, 0.025, 0.273, 2, 0.012), hose, foot, 0, -0.068, 0.053);
  }
  if (look.cut === 'child') head.scale.set(1.36, 1.17, 1.28);
  else if (look.cut === 'woman') head.scale.set(1.08, 1, 1.03);
  // The head joint is at chin height. The eyes are 114 mm above it and the crown is at 228 mm.
  const hat = look.hat;
  if (hat !== 'band') {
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
    neckL: cut === 'child' ? 0.048 : 0.073,
    shoulderW: cut === 'man' ? 0.234 : cut === 'child' ? 0.187 : 0.209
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
  j.root.name = 'resident ' + id;
  j.root.scale.setScalar(look.scale);
  const pail = new Node();
  j.root.add(pail);
  part(shape.cylinder(0.016, 0.016, 0.29, 12).rotateX(Math.PI / 2), mats.boots, pail);
  for (const s of [-1, 1]) part(shape.cylinder(0.006, 0.006, 0.236, 8), mats.brass, pail, 0, -0.118, s * 0.14);
  part(lathe([[0, -0.47], [0.119, -0.47], [0.146, -0.21], [0.13, -0.21], [0.125, -0.26]]), mats.boots, pail);
  for (const y of [-0.23, -0.42]) part(ring(y < -0.3 ? 0.125 : 0.145, 0.009), mats.brass, pail, 0, y, 0);
  const water = part(shape.cylinder(0.13, 0.13, 0.004, 24), new LitMaterial({ color: 0x51868c, roughness: 0.25 }), pail, 0, -0.248, 0);
  const rag = part(shape.roundedBox(0.146, 0.039, 0.116, 2, 0.016), mats.linen, j.root);
  part(shape.box(0.012, 0.04, 0.117), mats.trim, rag, 0.04, 0, 0);
  const gait = new FolkGait(j);
  const cup = new Node();
  j.root.add(cup);
  part(lathe([[0, 0], [0.046, 0], [0.059, 0.132], [0.05, 0.132], [0.048, 0.1], [0, 0.1]]), mats.boots, cup, 0, -0.065, 0.079);
  part(shape.torus(0.042, 0.009, 8, 16).rotateY(Math.PI / 2), mats.brass, cup, 0, 0, 0.037);
  const spoon = part(shape.cylinder(0.009, 0.009, 0.25, 10), mats.boots, j.root);
  part(puff(0.025, 0.044, 0.014), mats.boots, spoon, 0, -0.139, 0);
  const say = speakingMouth(head, id, rowsSurface);
  return {
    id, j, head, gait, left, right, pail, water, rag, cup, spoon, say, last: new Vec3(),
    angle: 0, velocity: 0, pace: 0, gaze: 0, attention: 0, pitch: 0, lean: 0, turn: 0, armL: new Vec3(), armR: new Vec3()
  };
}

export type Neighbour = Awaited<ReturnType<typeof makeNeighbour>>;

export async function makeNeighbour(id: Resident) {
  const spec = PEOPLE[id].spec;
  await Promise.all([readyHead(spec, heroDetail()), readyFace(spec.who), preloadHands()]);
  return builtInSlices(make(id), () => new Promise<void>(resolve => requestAnimationFrame(() => resolve())), 5);
}
