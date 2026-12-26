// Sections in millimetres along a hanging limb. The front and back of a
// bent joint fold in different places. Bake the cuts and weights once so
// the same cloth follows the arm or leg all the way through a reach.
import { Attribute, Vec3, type Material, type Node } from '../../engine/api/index.ts';
import { rowsSurface } from './merchant';
import { Sculpt } from './shapes';
import type { Joints } from './rig';

type Section = [height: number, halfWidth: number, depth: number, outside: number, forward: number];
type SectionWeight = (height: number, outer: number, front: number) => number;

function ease(value: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

function fabric(parent: Node, bones: Node[], material: Material, side: number, rows: Section[],
    size: number, leg: boolean, weight: SectionWeight) {
  const weights: number[] = [];
  const grid = rows.map(([y, width, depth, shift, ahead]) => Array.from({ length: 25 }, (_, i) => {
    const a = i * Math.PI / 12, x = Math.sin(a), z = Math.cos(a), outer = side * x;
    const crease = leg ? -454 : -303;
    const bend = Math.exp(-(((y - crease) / 77) ** 2));
    // Carry cloth diagonally into the inside crease. The outside stays
    // stretched across the point of the elbow or the front of the kneecap.
    const inside = (1 + (leg ? -z : z)) / 2;
    const pull = inside * bend * Math.sin(0.225 * (y - crease) + 2.6 * outer);
    const ripple = Math.sin(6 * a + side * y * 0.022) + 0.47 * Math.sin(9 * a - y * 0.04);
    const fold = 1 + 0.017 * ripple + 0.061 * pull;
    const slope = leg ? 0 : ease(y, -45, 29) * outer * 15;
    weights.push(weight(y, outer, z));
    return new Vec3((side * shift + x * width * fold) * size, y - slope + 1.3 * ripple + 2 * pull,
      (ahead + z * depth * fold) * size).multiplyScalar(0.001);
  }));
  const shape = rowsSurface(grid, 3);
  shape.setAttribute('skinK', new Attribute(new Float32Array(weights), 1));
  const normals = shape.attributes.normal, mean = new Vec3(), other = new Vec3();
  for (let i = 0; i < normals.count; i += 25) {
    mean.fromBufferAttribute(normals, i).add(other.fromBufferAttribute(normals, i + 24)).normalize();
    normals.setXYZ(i, mean.x, mean.y, mean.z);
    normals.setXYZ(i + 24, mean.x, mean.y, mean.z);
  }
  new Sculpt().skinChain(shape, material, parent, bones).build();
}

// The centre of the deltoid sits out from the shoulder. Turn the inside
// seam in towards the collar instead of capping the arm with a sphere.
const shoulder: Section[] = [
  [-153, 61, 67, 0, 0], [-136, 63, 69, 0, 1], [-109, 66, 72, 0, 0],
  [-86, 70, 76, -2, -3], [-50, 76, 79, -6, -4], [-18, 79, 76, -11, -4],
  [8, 79, 71, -19, -3], [24, 74, 63, -27, -2], [40, 61, 49, -41, -1],
  [52, 44, 34, -57, 0], [57, 26, 16, -66, 0], [51, 3, 3, -70, 0],
];
const elbow: Section[] = [
  [-570, 34, 30, 0, 0], [-551, 35, 32, 0, 0], [-512, 40, 37, 0, 0],
  [-465, 46, 43, 1, 1], [-417, 54, 51, 2, 3], [-389, 58, 56, 3, 3],
  [-363, 57, 54, 4, 1], [-346, 52, 52, 3, -2], [-330, 56, 53, 2, -4],
  [-318, 51, 51, 0, -5], [-305, 50, 52, 0, -8], [-293, 51, 51, 0, -8],
  [-281, 48, 50, -1, -7], [-268, 52, 55, -1, -5], [-254, 53, 52, 0, -3],
  [-241, 50, 55, 0, 0], [-219, 56, 61, 0, 1], [-192, 60, 65, 0, 2],
  [-171, 59, 65, 0, 0],
];
const rolled: Section[] = [
  [-265, 59, 63, 0, 0], [-240, 61, 65, 0, 0], [-222, 62, 66, 0, 0],
  [-196, 61, 69, -1, 1], [-179, 58, 63, 0, 1],
];

export function tailoredSleeve(j: Joints, side: number, size: number, shirt: Material, upper: Material, short = false) {
  const arm = side > 0 ? j.shoulderL : j.shoulderR, fore = side > 0 ? j.elbowL : j.elbowR;
  const bones = [j.chest, arm, fore];
  const blend: SectionWeight = (y, outer, front) => {
    const neck = ease(y, -51, 58) * (1 - ease(outer, -0.74, 0.84));
    const crease = -286 + 25 * front;
    const elbowShare = short ? 0 : 1 - ease(y, crease - 42, crease + 42);
    return (1 - neck + elbowShare) * 0.5;
  };
  const start = short ? rolled : elbow;
  if (upper === shirt) fabric(arm, bones, shirt, side, [...start, ...shoulder], size, false, blend);
  else {
    fabric(arm, bones, shirt, side, [...start, shoulder[0]], size, false, blend);
    fabric(arm, bones, upper, side, shoulder, size, false, blend);
  }
}

// The trouser leg narrows above the kneecap. Carry its seam into the top
// of the boot, curving the thigh outwards and the calf back in.
const breeches: Section[] = [
  [-618, 55, 61, 0, -6], [-574, 62, 66, 0, -6], [-552, 64, 68, 0, -5],
  [-536, 69, 73, 1, -5], [-522, 66, 68, 0, -3], [-505, 59, 62, 0, 2],
  [-489, 58, 63, 0, 4], [-470, 62, 69, 0, 6], [-454, 64, 70, 0, 7],
  [-438, 63, 68, 0, 6], [-423, 64, 70, 1, 3], [-412, 69, 74, 1, 1],
  [-393, 67, 75, 1, 1], [-380, 73, 78, 1, 2], [-349, 75, 85, 2, 4],
  [-299, 83, 94, 3, 7], [-224, 89, 98, 2, 4], [-150, 91, 102, -2, 1],
  [-79, 93, 103, -8, -1], [-30, 96, 105, -13, -4], [29, 89, 101, -18, -5],
];

export function trouserLeg(j: Joints, side: number, size: number, cloth: Material) {
  const thigh = side > 0 ? j.thighL : j.thighR, shin = side > 0 ? j.kneeL : j.kneeR;
  fabric(thigh, [thigh, shin], cloth, side, breeches, size, true, (y, _, front) =>
    1 - ease(y, -510 + 12 * front, -416 + 12 * front));
}
