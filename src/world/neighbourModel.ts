// Residents wear layered linen, wool and leather on the village rig. One head per person, built on first sight.
import { LitMaterial, Node, Vec3, mergeGeometries, type Geometry } from '../engine/api/index.ts';
import { clothing } from '../entities/models/cottageWear';
import { gardenDress } from '../entities/models/gardenDress';
import { villageHair } from '../entities/models/villageHair';
import { speakingMouth } from '../entities/models/neighbourMouth';
import { quilt } from '../entities/models/bedtime';
import { rowsSurface } from '../entities/models/merchant';
import * as shape from '../engine/api/shapes/index.ts';
import { createKit } from '../core/materials';
import { leather, pbrMaterialMaps, readyFace, wool } from '../core/textures';
import { PEOPLE } from '../data/neighbours';
import type { Resident } from '../data/neighbourTalk';
import { heroDetail } from '../entities/models/detail';
import { FolkGait } from '../entities/models/folkGait';
import { footShape } from '../entities/models/ik';
import { VILLAGE_WALK } from '../entities/models/villageStride';
import { bare, buildHand, poseHand, preloadHands } from '../entities/models/hands';
import { buildNeck, handSkin, headSteps, readyHead } from '../entities/models/head';
import { buildHumanoid, part } from '../entities/models/rig';
import { lathe, stripRig, taperTube } from '../entities/models/shapes';
import { builtInSlices } from '../entities/models/steps';
import { embroidery } from './embroidery';
import { honeyCake } from './honeyCake';
import { noticeSketch } from './noticeSketch';

const weave = (color: number, recipe = wool) =>
  new LitMaterial({ color, ...pbrMaterialMaps(recipe(), 1.6, 0.75), roughness: 0.88 });
const ring = (radius: number, width: number) => shape.torus(radius, width, 6, 28).rotateX(Math.PI / 2);
const puff = (w: number, h: number, d: number) => shape.sphere(1, 18, 12).scale(w, h, d);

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
  buildNeck(j.neck, kit, spec.who, j.P.neckL, j.head);
  yield;
  const size = cut === 'man' ? 1.02 : 0.92;
  const left = buildHand(j.handL, 1, skin, skin, size, skin), right = buildHand(j.handR, -1, skin, skin, size, skin);
  for (const hand of [left, right]) {
    bare(hand, true);
    poseHand(hand, 0.43, 0.12);
  }
  yield;
  const mats = clothing(j, id);
  yield;
  const headwear = villageHair(j, head, id, mats.trim, mats.brass);
  yield;
  const drape = id === 'mara' || id === 'ena' || id === 'lark' || id === 'nessa' || id === 'fenn'
    ? gardenDress(j, kit, id) : undefined;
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
  // Both side loops share the leather draw. Leave room behind the grip for
  // the knuckles even when the courier stoops to lower the parcel.
  const loops: Geometry[] = [];
  for (const s of [-1, 1]) {
    loops.push(shape.roundedBox(0.027, 0.239, 0.284, 2, 0.009).translate(s * 0.115, 0, 0));
    loops.push(shape.cylinder(0.013, 0.013, 0.123, 10).toNonIndexed().translate(s * 0.266, 0.061, -0.023));
    for (const y of [0, 0.122]) {
      loops.push(shape.roundedBox(0.163, 0.019, 0.031, 2, 0.008).translate(s * 0.195, y, -0.023));
    }
  }
  part(mergeGeometries(loops), mats.boots, bundle);
  part(shape.roundedBox(0.421, 0.026, 0.287, 2, 0.008), mats.trim, bundle);
  const note = part(shape.roundedBox(0.22, 0.012, 0.156, 2, 0.004), mats.linen, j.root);
  const receipt = new Node();
  note.add(receipt);
  for (let n = 0; n < 5; n++) {
    part(shape.box(0.15 - (n % 3) * 0.02, 0.002, 0.003), mats.boots, receipt, 0, 0.007, 0.04 - 0.017 * n);
  }
  const sketch = noticeSketch(note, id);
  const pencil = part(shape.cylinder(0.005, 0.005, 0.15, 7).translate(0, 0.0095, 0), mats.boots, j.root);
  part(shape.cylinder(0.005, 0.0014, 0.014, 7), mats.linen, pencil, 0, -0.0725, 0);
  part(shape.cylinder(0.0014, 0.0004, 0.005, 7), mats.boots, pencil, 0, -0.082, 0);
  part(shape.cylinder(0.0054, 0.0054, 0.006, 9), mats.brass, pencil, 0, 0.076, 0);
  const rag = part(shape.roundedBox(0.146, 0.039, 0.116, 2, 0.016), mats.linen, j.root);
  part(shape.box(0.012, 0.04, 0.117), mats.trim, rag, 0.04, 0, 0);
  const gait = new FolkGait(j, footShape(j.ankleL, j.root), VILLAGE_WALK);
  const cup = new Node();
  j.root.add(cup);
  part(lathe([[0, 0], [0.057, 0], [0.058, 0.012], [0.063, 0.025], [0.059, 0.128],
    [0.061, 0.14], [0.052, 0.14], [0.05, 0.113], [0, 0.113]], 26), vessel, cup, 0.108, -0.07, 0);
  for (const y of [-0.056, 0.043, 0.068]) part(ring(0.06, 0.003), mats.brass, cup, 0.108, y, 0);
  part(shape.torus(0.036, 0.008, 8, 20).scale(1, 1.18, 1), vessel, cup, 0.036, 0, 0);
  part(shape.cylinder(0.05, 0.05, 0.003, 24), mats.boots, cup, 0.108, 0.045, 0);
  const stream = part(shape.cylinder(0.009, 0.014, 1, 9), new LitMaterial({ color: 0xa1d7db, roughness: 0.12 }), j.root);
  stream.castShadow = false;
  const cover = quilt(j.root, id, mats.linen);
  const spoon = part(shape.cylinder(0.009, 0.009, 0.25, 10), mats.boots, j.root);
  part(puff(0.025, 0.044, 0.014), mats.boots, spoon, 0, -0.139, 0);
  const say = speakingMouth(head, id, rowsSurface);
  const mouth = head.group.getObjectByName(id + ' mouth')!;
  return {
    id, j, head, mouth, headwear, drape, gait, left, right, pail, water, stream, cover,
    rag, cup, spoon, bundle, note, receipt, sketch, pencil, sewing: embroidery(j.root, mats), say, last: new Vec3(),
    affection: 0, coatAt: new Vec3(), biscuit: honeyCake(right.vis), purse: mats.purse, snacking: false,
    angle: 0, velocity: 0, pace: 0, gaze: 0, attention: 0, pitch: 0, lean: 0, turn: 0, armL: new Vec3(), armR: new Vec3()
  };
}

export type Neighbour = Awaited<ReturnType<typeof makeNeighbour>>;

export async function makeNeighbour(id: Resident, pause = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))) {
  const spec = PEOPLE[id].spec;
  await Promise.all([readyHead(spec, heroDetail()), readyFace(spec.who), preloadHands()]);
  return builtInSlices(make(id), pause, 5);
}
