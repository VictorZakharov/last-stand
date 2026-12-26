// The bucket follows the same clock as the worker. At the river the worker bends both knees to dip it,
// then carries the weight in both hands. Empty, full and the falling stream all follow from the trip.
import { Quat, Vec3, mergeGeometries, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Chore } from '../../data/farmLife';
import { BAIL, ease, pailPose, SET_DOWN } from '../../data/farmWater';
import { joint, part, reachArm, type Joints } from './rig';
import { fistReach, hold, type Hand } from './hands';
import { pailWater } from './pailWater';

export function farmPail(j: Joints, wood: Material, band: Material, garden: boolean, hands: { L: Hand; R: Hand }) {
  const pail = joint(j.root), stream = joint(j.root);
  pail.name = 'river bucket';
  stream.name = 'water falling';
  const staves = Array.from({ length: 16 }, (_, k) => {
    const angle = k * Math.PI / 8;
    return shapes.box(0.057, 0.288, 0.016).translate(0, 0, 0.145).rotateY(angle);
  });
  staves.push(shapes.cylinder(0.143, 0.143, 0.014, 24).translate(0, -0.137, 0));
  part(mergeGeometries(staves), wood, pail);
  // Linnet's lifting irons swivel on the side bosses. The grips stay level
  // while the barrel tips into the water and turns back under its load.
  const grip = garden ? joint(j.root) : pail;
  const height = garden ? BAIL : 0;
  if (garden) grip.name = 'pail grips';
  part(mergeGeometries([-1, 1].flatMap(s => [
    shapes.torus(0.154, 0.012, 6, 32).rotateX(Math.PI / 2).translate(0, s * 0.104, 0),
    shapes.cylinder(0.033, 0.033, 0.032, 16).rotateZ(Math.PI / 2).translate(s * 0.157, 0, 0),
  ])), band, pail);
  part(mergeGeometries([-1, 1].flatMap(s => [
    ...(garden ? [
      shapes.box(0.014, height, 0.033).translate(s * 0.175, height * 0.5, 0),
      shapes.cylinder(0.026, 0.026, 0.019, 12).rotateZ(Math.PI / 2).translate(s * 0.175, height, 0),
    ] : []),
    shapes.cylinder(0.016, 0.016, 0.122, 16).rotateZ(Math.PI / 2).translate(s * 0.224, height, 0),
    shapes.cylinder(0.024, 0.024, 0.012, 16).rotateZ(Math.PI / 2).translate(s * 0.286, height, 0),
  ])), band, grip);
  const water = pailWater(pail, stream, garden);
  const loose = new Quat(), hanging = new Quat(), fore = new Quat();
  const wrist = new Vec3(), pole = new Vec3(), axis = new Vec3(), up = new Vec3(), offset = new Vec3();
  // Each hand closes around a side pin. The vessel can rotate around the line between
  // those pins without twisting the wrists upside down or moving the hands off the wood.
  return (chore: Chore, phase: number, clock = 0) => {
    const walking = chore === 'empty' || chore === 'full';
    const t = walking ? (chore === 'full' ? 3.5 : 0) : phase;
    pail.visible = walking || chore === 'fill' || chore === 'pour';
    grip.visible = pail.visible;
    stream.visible = false;
    if (!pail.visible) return false;

    const { y, z, angle, reach } = pailPose(t);
    const dip = ease((t - 0.14) / (garden ? 1.05 : 1.24)) - ease((t - 1.98) / 1.4);
    const lift = chore === 'empty' ? ease(phase) : chore === 'pour' ? ease((SET_DOWN - t) / 0.98) : 1;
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
    // Keep a little room for the skirt before the knees start to fold.
    const carry = garden ? (1 - reach) * (1 - down - release) ** 2 : 0;
    // Reach a little farther when the bottom swings back towards the apron.
    const extend = garden ? dip * dip : 0;
    j.spine.rotation.x = 0.07 + 0.095 * carry + 0.045 * extend + (garden ? 0.787 : 0.62) * down + 0.18 * reach;
    j.chest.rotation.x = 0.035 + (garden ? 0.43 : 0.37) * down + 0.075 * reach;
    // Check the landing before the water spills, then follow the last drops down.
    const watching = ease((t - 3.5) / 0.55) * ease((6.6 - t) / 0.74);
    j.neck.rotation.x = 0.15 - (garden ? 0.434 : 0.26) * down;
    j.head.rotation.x = (0.13 - 0.18 * down + 0.09 * watching) * (1 - release);
    j.head.rotation.y = (garden ? -0.085 : 0.085) * watching;
    j.neck.rotation.x *= 1 - release;
    // Carry the pins forward ahead of the knees, then down. Keep the bucket
    // at the same point on the ground while her fingers open and she stands.
    const forward = 0.026 * carry + 0.028 * extend + 0.154 * (down + release) + (garden ? 0.182 * ease((down + release) / 0.83) : 0);
    pail.position.set(0, release ? 0.148 : y + j.body.position.y - 0.245 * down * down - 0.056 * (1 - lift),
      z + forward);
    if (garden) {
      // Carry below the chest. As she reaches forward to pour, lift to
      // the height used by the stream's flight calculation.
      const low = carry * (1 - ease((t - 3.5) / 0.8) + ease((t - 5.9) / 0.7));
      pail.position.y -= height * dip + 0.186 * low;
      pail.position.z += 0.051 * dip + 0.055 * low;
      grip.position.copy(pail.position);
    }
    pail.rotation.x = dip * (garden ? 0.61 : 0.41) + angle;
    j.root.updateMatrixWorld(true);
    for (const s of [-1, 1]) {
      const hand = s > 0 ? hands.L : hands.R;
      const shoulder = s > 0 ? j.shoulderL : j.shoulderR;
      const elbow = s > 0 ? j.elbowL : j.elbowR;
      axis.set(-s, 0, 0).transformDirection(j.root.matrixWorld);
      up.set(0, 0.31 + down * 0.93, -1 + 0.57 * down).transformDirection(j.root.matrixWorld);
      grip.localToWorld(wrist.set(s * 0.225, height, 0));
      wrist.sub(fistReach(hand, axis, up, 0.016, offset));
      const free = ease(release * 2.1);
      if (free > 0) {
        // Open the fingers before leaving the pin and pass outside the bucket on rising.
        j.root.localToWorld(offset.set(s * (0.285 + 0.085 * Math.sin(Math.PI * free)), 0.866 - (0.56 - height) * down, 0.08 + down * 0.29));
        wrist.lerp(offset, free);
      }
      j.chest.worldToLocal(wrist);
      pole.set(s * 0.6, -1, -0.34);
      const stand = ease((release - 0.47) / 0.53);
      hanging.copy(shoulder.quaternion);
      fore.copy(elbow.quaternion);
      reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, wrist, pole);
      shoulder.quaternion.slerp(hanging, stand);
      elbow.quaternion.slerp(fore, stand);
      if (free < 1) {
        loose.copy(hand.vis.quaternion);
        hold(hand, axis, 0.016, up);
        hand.vis.quaternion.slerp(loose, free);
      }
    }
    water(t, clock);
    return true;
  };
}
