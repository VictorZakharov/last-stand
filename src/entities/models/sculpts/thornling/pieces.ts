// The Thornling, sculpted whole on its rig: a small mischievous goblin grown of braided roots, a carved gourd of a head
// with great glowing eyes and a sprig of leaves, sap's light between the roots of its chest.
import { Material, mergeGeometries, Node, Quat, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { BodyForm } from '../../form/bodyForm';
import { atRest, boxOf, netPieces, placed, tinted, type FormNet, type Pieces } from '../../form/pieces';
import { spikes, type Spike } from '../../form/spikes';
import type { Joints } from '../../rig';
import { leaf, noise3 } from '../../shapes';
import { arm, CHEST, leg, tail as tailOf, trunk } from './body';
import { ears, eye, headOf, jawForm, mossCap, sprig, tusks } from './head';
import { sprigs } from '../../form/moss';
import { thornlingRig, type ThornlingRig } from './rig';
import { LEAVES, MOSS, MOSS_TIPS, SAP, THORN } from './tones';

/** Its pieces on `rig`, or for the worker on one of their own. */
export const sculpt = (rig: ThornlingRig = thornlingRig(new Material())): Pieces => thornlingPieces(rig);

function thornlingPieces({ j, jaw, crown, tail }: ThornlingRig): Pieces {
  const bones = [
    j.hips, j.spine, j.chest, j.neck, j.head, j.shoulderL, j.elbowL, j.handL, j.shoulderR, j.elbowR, j.handR,
    j.thighL, j.kneeL, j.ankleL, j.thighR, j.kneeR, j.ankleR, ...tail,
  ];
  const thorns = (list: Spike[]) => (): Geometry => spikes(list, ...THORN);
  return {
    ...netPieces('wood', bones, () => thornlingForm(j, tail, bones), bodyNets(j, tail)),
    ...netPieces('wood', [jaw], () => grained(jawForm(j, jaw), j), { jaw: jawNet(j, jaw) }),
    tusks: { in: 'wood', on: jaw, make: tusks },
    ears: { in: 'wood', on: j.head, make: ears },
    sprig: { in: 'leaf', on: crown, make: sprig },
    eyes: { in: 'eye', on: j.head, twin: j.head, make: eye },
    moss: { in: 'leaf', on: j.head, make: () => tinted(mossCap(), MOSS) },
    mossSprigs: { in: 'leaf', on: j.head, make: () => sprigs(mossCap(), { count: 640, long: 0.017, wide: 0.0042, stand: 0.42, root: MOSS, tips: MOSS_TIPS, seed: 5 }) },
    heart: { in: 'sap', on: j.chest, make: heart },
    backBuds: { in: 'sap', on: j.chest, make: () => buds(BACK_BUDS) },
    backThorns: { in: 'wood', on: j.chest, make: thorns(BACK) },
    waistThorns: { in: 'wood', on: j.spine, make: thorns([rake(0.1, -0.062, 0.05), rake(0.05, -0.058, 0.044)]) },
    armThorns: { in: 'wood', on: j.elbowL, twin: j.elbowR, make: thorns(FOREARM) },
    shoulderThorns: { in: 'wood', on: j.shoulderL, twin: j.shoulderR, make: thorns([
      { at: [0.026, 0.026, -0.008], way: [0.7, 1, -0.3], long: 0.05, r: 0.012, hook: [0.008, 0, 0] },
      { at: [0.03, -0.05, -0.02], way: [0.7, 0.4, -0.8], long: 0.04, r: 0.0095 },
    ]) },
    tailLeaves: { in: 'leaf', on: tail[4], make: tailLeaves },
  };
}

const rake = (y: number, z: number, long: number, x = 0): Spike => ({ at: [x, y, z], way: [x * 4, 0.6, -1], long, r: long * 0.22, hook: [0, long * 0.25, 0], segments: 3 });
const BACK = [rake(0.17, -0.052, 0.062), rake(0.13, -0.078, 0.082), rake(0.085, -0.09, 0.086), rake(0.035, -0.09, 0.075), rake(-0.015, -0.082, 0.06),
  rake(0.14, -0.06, 0.05, 0.055), rake(0.14, -0.06, 0.05, -0.055), rake(0.06, -0.076, 0.05, 0.062), rake(0.06, -0.076, 0.05, -0.062)];
const FOREARM: Spike[] = [0, 1, 2, 3].map((i) => ({
  at: [0.016, -0.03 - i * 0.052, -0.022], way: [0.45, 0.25, -1], long: 0.05 - i * 0.007, r: 0.011 - i * 0.0012, hook: [0, 0.014, 0], segments: 3,
}));

/** A bud of sap: where it sits, the way it points, how long it is (m). */
type Bud = [at: Vec3Tuple, way: Vec3Tuple, long: number];
/** Two on each shoulder: from the run's camera its head and shoulders are all that's seen of it. A few large ones, and
 *  none on its crown: ten small ones with a pale crown read as one speckled weed on the forest's floor. */
const BACK_BUDS: Bud[] = [-1, 1].flatMap((side): Bud[] => [
  [[side * 0.094, 0.166, -0.014], [side * 0.8, 1, -0.35], 0.074], [[side * 0.05, 0.13, -0.072], [side * 0.6, 0.7, -1], 0.056],
]);

/** Buds of sap, each dark green where it grows out and brightest at its tip (its uv's v is how strongly it glows). */
function buds(list: Bud[]): Geometry {
  return mergeGeometries(list.map(([at, way, long]) => {
    const bud = shapes.sphere(1, 8, 6);
    const point = bud.attributes.position;
    for (let i = 0; i < point.count; i++) {
      const up = point.getY(i) * 0.5 + 0.5;
      const wide = long * (0.42 - up * 0.2);
      point.setXYZ(i, point.getX(i) * wide, (up - 0.12) * long, point.getZ(i) * wide);
      bud.attributes.uv.setXY(i, 0.5, 0.04 + 0.94 * up ** 1.4);
    }
    bud.computeVertexNormals();
    bud.applyQuaternion(new Quat().setFromUnitVectors(new Vec3(0, 1, 0), new Vec3(...way).normalize()));
    return tinted(placed(bud, at), SAP);
  }))!;
}

/** Its heart of sap, seen between the roots of its chest: hot in patches, dimmer towards its foot. */
function heart(): Geometry {
  const ball = shapes.sphere(1, 20, 14);
  const point = ball.attributes.position;
  const patches = noise3(61);
  for (let i = 0; i < point.count; i++) {
    const [x, y, z] = [point.getX(i), point.getY(i), point.getZ(i)];
    ball.attributes.uv.setXY(i, 0.5, Math.max(0.12, Math.min(0.98, 0.62 + y * 0.18 + (patches(x * 3.4, y * 3.4, z * 3.4) - 0.5) * 1.5)));
  }
  return tinted(placed(ball.scale(CHEST.half[0] * 0.88, CHEST.half[1] * 0.88, CHEST.half[2] * 0.86), CHEST.middle), SAP);
}

function tailLeaves(): Geometry {
  const flat = (geometry: Geometry): Geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
  return mergeGeometries([[0, 0.105, 0], [0.75, 0.085, 1], [-0.8, 0.08, 2]].map(([aside, long, shade]) => (
    placed(tinted(flat(leaf(long, 0.05, 0.3, 0.3, 4)), LEAVES[shade]), [0, 0, -0.06], [-Math.PI / 2 + 0.2, 0, aside] as Vec3Tuple)
  )))!;
}

function thornlingForm(j: Joints, tail: Node[], bones: Node[]): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 0.7;
  headOf(form, j);
  trunk(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  leg(form, j.thighL, j.kneeL, j.ankleL, 1);
  leg(form, j.thighR, j.kneeR, j.ankleR, -1);
  tailOf(form, tail);
  return grained(form, j);
}

/** `form` with its wood's grain and its moss: the body's and the jaw's, one over the seam between them. */
function grained(form: BodyForm, j: Joints): BodyForm {
  const coarse = noise3(47);
  const fine = noise3(83);
  form.lumps = (x, y, z) => (coarse(x * 34, y * 14, z * 34) - 0.5) * 0.004 + (fine(x * 90, y * 24, z * 90) - 0.5) * 0.002;
  const crownY = atRest(j.root, j.head)[0].y + 0.15;
  form.mottle = (x, y, z, out) => {
    const light = 0.75 + coarse(x * 20 + 9, y * 9, z * 20) * 0.5 + (fine(x * 80, y * 16 + 5, z * 80) - 0.5) * 0.62;
    // moss in patches, over its crown the most
    const grown = coarse(x * 13 + 40, y * 13, z * 13) * 0.55 + fine(x * 45, y * 45, z * 45 + 9) * 0.35 + Math.max(0, Math.min(0.24, (y - crownY) * 5)) * (z < 0.06 ? 1 : 0.4);
    const moss = Math.max(0, Math.min(1, (grown - 0.545) * 11));
    out.set(light + (light * MOSS[0] / 0.27 - light) * moss, light + (light * MOSS[1] / 0.15 - light) * moss, light + (light * MOSS[2] / 0.07 - light) * moss);
  };
  return form;
}

function jawNet(j: Joints, jaw: Node): FormNet {
  const [{ y, z }] = atRest(j.root, jaw);
  return { box: boxOf([-0.14, y - 0.1, z - 0.13], [0.14, y + 0.06, z + 0.12]), on: [jaw], net: { cell: 0.0042, triangles: 1300, error: 0.0008 } };
}

function bodyNets(j: Joints, tail: Node[]): Record<string, FormNet> {
  const [head, hand, knee, ankle] = atRest(j.root, j.head, j.handL, j.kneeL, j.ankleL);
  const [shoulder, thigh] = atRest(j.root, j.shoulderL, j.thighL);
  const neckY = head.y + 0.045;
  const waistY = 0.64;
  const kneeY = knee.y - 0.05;
  const ankleY = ankle.y + 0.03;
  const wristY = hand.y + 0.012;
  // (each limb is a net of its own, its roots running in among the trunk's: in one net they fused where they touch at
  // rest, and tore into flakes as they moved)
  const arms = { L: [j.shoulderL, j.elbowL, j.handL], R: [j.shoulderR, j.elbowR, j.handR] };
  const legs = { L: [j.thighL, j.kneeL, j.ankleL], R: [j.thighR, j.kneeR, j.ankleR] };
  const nets: Record<string, FormNet> = {
    head: { on: [j.head], box: boxOf([-0.14, head.y - 0.06, -0.14], [0.14, head.y + 0.25, 0.175]), net: { cell: 0.0044, triangles: 5000, error: 0.0008 } },
    trunk: { on: [j.neck, j.chest, j.spine, j.hips], box: boxOf([-0.2, waistY - 0.006, -0.14], [0.2, neckY + 0.006, 0.14]), net: { cell: 0.0056, triangles: 2500, error: 0.0028 } },
    hips: { on: [j.spine, j.hips], box: boxOf([-0.16, 0.4, -0.13], [0.16, waistY, 0.13]), net: { cell: 0.0056, triangles: 1000, error: 0.0028 } },
    tail: { on: tail, box: boxOf([-0.03, 0.52, -0.46], [0.03, 0.59, -0.075]), net: { cell: 0.007, triangles: 180, error: 0.003 } },
  };
  for (const side of [1, -1] as const) {
    const name = side > 0 ? 'L' : 'R';
    nets[`arm${name}`] = { on: arms[name], box: boxOf([0.03, wristY, -0.09], [0.26, shoulder.y + 0.11, 0.09], side), net: { cell: 0.005, triangles: 960, error: 0.0026 } };
    nets[`thigh${name}`] = { on: legs[name], box: boxOf([-0.03, kneeY, -0.1], [0.22, thigh.y + 0.13, 0.1], side), net: { cell: 0.0056, triangles: 700, error: 0.0028 } };
    nets[`hand${name}`] = { on: arms[name], box: boxOf([0.02, hand.y - 0.24, -0.16], [0.26, wristY + 0.006, 0.12], side), net: { cell: 0.0038, triangles: 760, error: 0.0022 } };
    nets[`shin${name}`] = { on: legs[name], box: boxOf([0.0, ankleY, -0.09], [0.2, kneeY + 0.007, 0.09], side), net: { cell: 0.0055, triangles: 420, error: 0.0028 } };
    nets[`foot${name}`] = { on: legs[name], box: boxOf([-0.02, ankle.y - 0.06, -0.1], [0.24, ankleY + 0.006, 0.16], side), net: { cell: 0.0046, triangles: 480, error: 0.0024 } };
  }
  return nets;
}
