// The bucket follows the same clock as the worker. At the river the worker bends both knees to dip it,
// then carries the weight in both hands. Empty, full and the falling stream all follow from the trip.
import { Vec3, mergeGeometries, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Chore } from '../../data/farmLife';
import { joint, part, type Joints } from './rig';
import { solveArm } from './armIK';

const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export function farmPail(j: Joints, wood: Material, band: Material, water: Material, garden: boolean) {
  const pail = joint(j.root), stream = joint(j.root);
  pail.name = 'river bucket';
  stream.name = 'water falling';
  const staves = Array.from({ length: 16 }, (_, k) => {
    const angle = k * Math.PI / 8;
    return shapes.box(0.057, 0.288, 0.016).translate(0, 0, 0.145).rotateY(angle);
  });
  staves.push(shapes.cylinder(0.143, 0.143, 0.014, 24).translate(0, -0.137, 0));
  part(mergeGeometries(staves), wood, pail);
  part(mergeGeometries([-1, 1].flatMap(s => [
    shapes.torus(0.154, 0.012, 6, 32).rotateX(Math.PI / 2).translate(0, s * 0.104, 0),
    shapes.box(0.05, 0.038, 0.15).translate(s * 0.173, 0, 0),
  ])), band, pail);
  const level = part(shapes.cylinder(0.136, 0.136, 0.009, 24), water, pail);
  level.name = 'water level';
  const drop = shapes.sphere(1, 8, 6);
  const drops = Array.from({ length: 24 }, () => part(drop, water, stream));
  const wrist = new Vec3(), pole = new Vec3();
  return (chore: Chore, phase: number) => {
    const walking = chore === 'empty' || chore === 'full';
    const t = walking ? (chore === 'full' ? 3.5 : 0) : phase;
    pail.visible = walking || chore === 'fill' || chore === 'pour';
    stream.visible = chore === 'pour' && t > 4.22 && t < 6.24;
    if (pail.visible) {
      const down = ease(t / 1.35) - ease((t - 2) / 1.36);
      const tip = ease((t - 3.8) / 1.95) - ease((t - 5.95) / 1.04);
      const reach = ease((t - 3.6) / 1.4) - ease((t - 5.95) / 1.04);
      if (!walking) {
        const a = down * 1.33, b = down * 0.81;
        j.body.position.y = -0.46 * (1 - Math.cos(a)) - 0.44 * (1 - Math.cos(b));
        j.body.position.z = -0.46 * Math.sin(a) + 0.44 * Math.sin(b);
        for (const side of ['L', 'R'] as const) {
          j[`thigh${side}`].rotation.x = -a;
          j[`knee${side}`].rotation.x = a + b;
          j[`ankle${side}`].rotation.x = -b;
        }
      }
      j.spine.rotation.x = 0.06 + 0.63 * down + 0.16 * reach;
      j.chest.rotation.x = 0.03 + 0.37 * down + 0.06 * reach;
      j.neck.rotation.x = 0.19 - 0.17 * down;
      j.head.rotation.x = 0.13 - 0.16 * down;
      pail.position.set(0, 1.065 - 0.87 * down + 0.052 * reach + (walking ? j.body.position.y : 0), 0.39 + 0.18 * down + 0.16 * reach);
      pail.rotation.x = down * 0.46 + tip * 1.88;
      j.root.updateMatrixWorld(true);
      for (const s of [-1, 1]) {
        j.root.localToWorld(wrist.set(0.192 * s, pail.position.y + 0.034 + down * 0.058, pail.position.z - 0.073 + down * 0.04));
        pole.set(s * 0.55, -1, -0.32).transformDirection(j.root.matrixWorld);
        solveArm(j, s === 1, { wrist, pole, keep: 24 });
      }
      const remaining = ease((t - 1.16) / 0.75) - ease((t - 4.22) / 1.56);
      level.visible = remaining > 0.01;
      level.position.y = -0.116 + 0.214 * remaining;
      // The surface stays level under gravity. The last wedge recedes toward the pouring lip.
      level.rotation.x = -pail.rotation.x;
      level.scale.z = 1 - 0.41 * tip;
      level.scale.x = 1 - 0.44 * tip;
      level.position.z = 0.105 * tip;
      if (stream.visible) {
        stream.position.set(0, 0.14, 0.137).applyQuaternion(pail.quaternion).add(pail.position);
        drops.forEach((d, k) => {
          const age = ((t * 2 + k / drops.length) % 1) * 0.5;
          const emitted = t - age;
          d.position.set(Math.sin(k * 14) * 0.008, -4.9 * age * age, age * (0.58 + 0.05 * Math.cos(k * 8)));
          d.visible = emitted > 4.22 && emitted < 5.78 && stream.position.y + d.position.y > (garden ? 0.22 : 0.42);
          const r = 0.013 * (1 - ease((emitted - 5.35) / 0.45)) + 0.004;
          d.scale.set(r, r + 0.154 * age, r);
          d.rotation.x = -Math.atan2(0.58, 9.8 * age);
        });
      }
    }
    return pail.visible;
  };
}
