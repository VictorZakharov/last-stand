// The bucket follows the same clock as the worker. At the river the worker bends both knees to dip it,
// then carries the weight in both hands. Empty, full and the falling stream all follow from the trip.
import { Vec3, mergeGeometries, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Chore } from '../../data/farmLife';
import { joint, part, reachArm, type Joints } from './rig';
import { fistReach, hold, type Hand } from './hands';

const ease = (x: number) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export function farmPail(j: Joints, wood: Material, band: Material, water: Material, garden: boolean, hands: { L: Hand; R: Hand }) {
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
    shapes.cylinder(0.033, 0.033, 0.032, 16).rotateZ(Math.PI / 2).translate(s * 0.157, 0, 0),
    shapes.cylinder(0.016, 0.016, 0.122, 16).rotateZ(Math.PI / 2).translate(s * 0.224, 0, 0),
    shapes.cylinder(0.024, 0.024, 0.012, 16).rotateZ(Math.PI / 2).translate(s * 0.286, 0, 0),
  ])), band, pail);
  const level = part(shapes.cylinder(0.136, 0.136, 0.009, 24), water, pail);
  level.name = 'water level';
  const drop = shapes.sphere(1, 8, 6);
  const drops = Array.from({ length: 24 }, () => part(drop, water, stream));
  const wrist = new Vec3(), pole = new Vec3(), axis = new Vec3(), up = new Vec3(), offset = new Vec3();
  // Each hand closes around a side pin. The vessel can rotate around the line between
  // those pins without twisting the wrists upside down or moving the hands off the wood.
  const pose = (t: number) => {
    const tip = ease((t - 3.83) / 1.67) - ease((t - 5.64) / 0.92);
    const reach = ease((t - 3.52) / 0.95) - ease((t - 5.72) / 0.97);
    return { y: 1.04 + 0.036 * reach - 0.062 * tip, z: 0.36 + 0.166 * reach, angle: 1.57 * tip, reach };
  };
  return (chore: Chore, phase: number) => {
    const walking = chore === 'empty' || chore === 'full';
    const t = walking ? (chore === 'full' ? 3.5 : 0) : phase;
    pail.visible = walking || chore === 'fill' || chore === 'pour';
    stream.visible = chore === 'pour' && t > 4.3 && t < 5.94;
    if (!pail.visible) return false;

    const { y, z, angle, reach } = pose(t);
    const dip = ease((t - 0.14) / 1.24) - ease((t - 1.98) / 1.4);
    const lift = chore === 'empty' ? ease(phase) : chore === 'pour' ? ease((7 - t) / 0.98) : 1;
    const release = chore === 'empty' ? ease(-phase) : ease((t - 7.08) / 1.24);
    const down = dip + 1 - lift - release;
    // Sit back as the knees flex. Derive the bucket's height from the same hip descent
    // so it stays in reach halfway down as well as at the waterline.
    if (down > 0) {
      const a = down * 1.38, b = down * 1.02;
      j.body.position.y = -j.P.thighL * (1 - Math.cos(a)) - j.P.shinL * (1 - Math.cos(b));
      j.body.position.z = -j.P.thighL * Math.sin(a) + j.P.shinL * Math.sin(b);
      for (const side of ['L', 'R'] as const) {
        j[`thigh${side}`].rotation.x = -a;
        j[`knee${side}`].rotation.x = a + b;
        j[`ankle${side}`].rotation.x = -b;
      }
    }
    j.spine.rotation.x = 0.07 + 0.62 * down + 0.18 * reach;
    j.chest.rotation.x = 0.035 + 0.37 * down + 0.075 * reach;
    j.neck.rotation.x = 0.15 - 0.26 * down;
    j.head.rotation.x = 0.13 - 0.18 * down + 0.09 * reach;
    pail.position.set(0, release ? 0.148 : y + j.body.position.y - 0.245 * down * down - 0.056 * (1 - lift),
      z + 0.154 * (down + release));
    pail.rotation.x = dip * 0.41 + angle;
    j.root.updateMatrixWorld(true);
    for (const s of [-1, 1]) {
      const hand = s > 0 ? hands.L : hands.R;
      const shoulder = s > 0 ? j.shoulderL : j.shoulderR;
      const elbow = s > 0 ? j.elbowL : j.elbowR;
      axis.set(-s, 0, 0).transformDirection(j.root.matrixWorld);
      up.set(0, 0.31 + down * 0.93, -1 + 0.57 * down).transformDirection(j.root.matrixWorld);
      pail.localToWorld(wrist.set(s * 0.225, 0, 0));
      wrist.sub(fistReach(hand, axis, up, 0.016, offset));
      const free = ease(release * 2.1);
      if (free > 0) {
        // Open the fingers before leaving the pin and pass outside the bucket on rising.
        j.root.localToWorld(offset.set(s * (0.285 + 0.085 * Math.sin(Math.PI * free)), 0.866 - 0.56 * down, 0.08 + down * 0.29));
        wrist.lerp(offset, free);
      }
      j.chest.worldToLocal(wrist);
      pole.set(s * 0.6, -1, -0.34);
      reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wrist, pole);
      if (!free) hold(hand, axis, 0.016, up);
    }
    const tilt = pail.rotation.x;
    // Bound the horizontal surface by the lower lip and the bottom of the tilted pail.
    const c = Math.cos(tilt), s = Math.sin(tilt);
    const h = Math.min(-0.113 + 0.214 * ease((t - 1.05) / 0.85), 0.141 * c - 0.134 * s);
    level.visible = t > 1.08 && t < 5.45;
    if (level.visible) {
      const back = Math.min(0.134, Math.max(-0.134, (-0.129 * c - h) / Math.max(0.001, s)));
      level.visible = back < 0.133;
      const centre = (back + 0.134) / 2;
      level.rotation.x = -tilt;
      level.position.set(0, (h + s * centre) / c, centre);
      level.scale.z = Math.max(0.001, (0.134 - back) / (0.272 * c));
      level.scale.x = Math.sqrt(Math.max(0, 1 - (centre / 0.134) ** 2));
    }
    if (stream.visible) {
      // Sample the lip at release, not at the current tilt. Old drops continue on their
      // own arc while the worker pulls the rim back and rights the pail.
      drops.forEach((d, k) => {
        const age = ((t * 2 + k / drops.length) % 1) * 0.5;
        const emitted = t - age;
        const p = pose(emitted);
        const speed = (garden ? 0.74 : 0.86) + 0.04 * Math.cos(k * 8);
        const height = p.y + 0.144 * Math.cos(p.angle) - 0.137 * Math.sin(p.angle);
        const forward = p.z + 0.144 * Math.sin(p.angle) + 0.137 * Math.cos(p.angle);
        d.position.set(Math.sin(k * 14) * 0.008, height - 4.9 * age * age, forward + age * speed);
        d.visible = emitted > 4.3 && emitted < 5.45 && d.position.y > (garden ? 0.22 : 0.42);
        const r = 0.005 + 0.014 * (1 - ease((emitted - 5.02) / 0.43));
        d.scale.set(r, r + 0.105 * age, r);
        d.rotation.x = -Math.atan2(speed, 9.8 * age);
      });
    }
    return true;
  };
}
