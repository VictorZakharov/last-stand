// The water carrier's yoke: a beam hollowed to his neck and bound in leather where it lies across his shoulders, a hook at
// each end and a pail on a rope from it, hanging straight down however he bends.
import { Node, Quat, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { hold, seatHeld } from '../../entities/models/hands';
import { reachArm } from '../../entities/models/rig';
import { damp } from '../../util';
import type { Carry } from './acts';
import type { Body } from './folk';
import { add } from './kit';
import type { CastleMats } from './mats';
import { drawWater, filled } from './pailWater';
import { bucket } from './stores';

/** where the carrier's wrists go for his fists to be about it (they're brought onto it once it's where it goes: `yoke`) */
export const YOKE = { left: new Vec3(0.42, 1.48, 0.03), right: new Vec3(-0.42, 1.48, 0.03) };
/** the beam: how thick where it's held, where it lies on the chest (behind the neck, on the shoulders), how far out its hooks
 *  are, and how far under them the pails hang (m) */
const BEAM = { r: 0.028, up: 0.283, back: -0.108, hook: 0.585, drop: 0.92 };

/** The beam from one end to the other: slim where it's held, broad and flat over the shoulders. */
function carved(beam: Node, mats: CastleMats): void {
  const half = [[0.62, 0], [0.617, 0.017], [0.606, 0.025], [0.595, 0.02], [0.575, 0.02], [0.565, 0.026], [0.5, 0.027], [0.32, BEAM.r], [0.2, 0.034],
    [0.09, 0.042], [0, 0.043]];
  const outline = [...half.map(([x, r]) => [-x, r]), ...half.slice(0, -1).reverse()];
  add(beam, shapes.lathe(outline.map(([x, r]) => new Vec2(r, x)), 14).rotateZ(Math.PI / 2).scale(1, 0.86, 1), mats.timber);
  for (const x of [-0.13, 0, 0.13]) add(beam, shapes.torus(0.0415 - Math.abs(x) * 0.02, 0.005, 6, 18).rotateY(Math.PI / 2).scale(1, 0.86, 1), mats.leather, x, 0, 0);
}

/** The yoke across his shoulders, a pail swinging from each end. */
export function yoke(body: Body, mats: CastleMats): Carry {
  const beam = new Node();
  beam.position.set(0, BEAM.up, BEAM.back);
  body.j.chest.add(beam);
  beam.name = 'yoke beam';
  carved(beam, mats);
  const pails = [-1, 1].map((side) => {
    const rope = new Node();
    rope.position.set(side * BEAM.hook, 0, 0);
    beam.add(rope);
    add(rope, shapes.torus(0.027, 0.005, 6, 16).rotateY(Math.PI / 2), mats.iron, 0, 0, 0);
    add(rope, shapes.torus(0.014, 0.004, 5, 12), mats.iron, 0, -0.042, 0);
    add(rope, shapes.cylinder(0.007, 0.007, 0.47, 6), mats.sack, 0, -0.288, 0);
    const hook = new Node();
    hook.position.y = 0.442 - BEAM.drop;
    rope.add(hook);
    const pail = bucket(hook, mats, 0, -0.442, 0);
    const water = pail.getObjectByName('bucket water')!;
    const spill = add(body.root, shapes.cylinder(0.011, 0.018, 1, 6), mats.water, 0, 0, 0);
    spill.castShadow = false;
    spill.name = 'bucket stream';
    return { rope, hook, water, side, spill, fill: drawWater(body.root, mats, side, water), full: 0 };
  });
  const lip = new Vec3(), across = new Vec3(), grip = new Vec3(), under = new Vec3(), wrist = new Vec3();
  const level = new Quat(), swung = new Quat();
  const swing = new Node();
  const { j } = body;
  const fists = [body.hands.L, body.hands.R].map((hand) => {
    const palm = new Node();
    palm.name = 'yoke fist';
    hand.vis.parent!.add(palm);
    const [shoulder, elbow] = hand.s > 0 ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
    return { hand, palm, shoulder, elbow, pole: new Vec3(hand.s * 0.38, -1, 0.52) };
  });
  return (t, speed, _deed, dt, routine) => {
    beam.position.y = damp(beam.position.y, BEAM.up + routine.lift, 16, dt);
    beam.rotation.z = damp(beam.rotation.z, routine.tilt, 16, dt);
    beam.updateWorldMatrix(true, false);
    for (const { hand, palm, shoulder, elbow, pole } of fists) {
      // (hooked over it from before him, the wrist under it)
      const close = (): void => {
        hold(hand, across.set(hand.s, 0, 0).transformDirection(beam.matrixWorld), BEAM.r, under.set(0, -0.85, 0.5).transformDirection(body.root.matrixWorld));
        seatHeld(hand, palm, BEAM.r);
      };
      close();
      // (the arm taken to where the fist's own hollow is on the beam as it stands now: chased a frame behind, it closed on air)
      const joint = hand.vis.parent!;
      beam.localToWorld(wrist.set(hand.s * YOKE.left.x, 0, 0)).sub(palm.getWorldPosition(grip)).add(joint.getWorldPosition(grip));
      reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, j.chest.worldToLocal(wrist), pole, 1, 0.06);
      shoulder.updateWorldMatrix(false, true);
      close();
    }
    // (what the back and the beam are turned by undone, but for the way he faces: the ropes hang by their own weight)
    beam.getWorldQuaternion(level).invert().multiply(body.root.getWorldQuaternion(swung));
    pails.forEach((entry, k) => {
      const { rope, hook, water, spill, side } = entry;
      const wide = 0.03 + 0.06 * Math.min(1, speed);
      swing.rotation.set(Math.sin(t * 4.1 + k) * wide, 0, Math.sin(t * 2.9 + k * 2) * wide * 0.6);
      rope.quaternion.copy(level).multiply(swing.quaternion);
      const pouring = routine.action === 'tip' && routine.reach === side;
      const tilt = pouring ? Math.sin(Math.PI * routine.u) : 0;
      hook.rotation.z = side * tilt * 1.47;
      if (routine.action === 'lift') entry.full = filled(routine.u);
      if (pouring) entry.full = Math.min(entry.full, Math.max(0, 1 - (routine.u - 0.18) * 2));
      const fill = Math.min(entry.full, Math.max(0, 1 - 1.2 * tilt));
      water.visible = fill > 0.025;
      water.position.y = 0.016 + 0.204 * fill;
      water.scale.setScalar(0.84 + 0.16 * fill);
      // Undo both the rope swing and the bail tilt, leaving only his heading.
      water.quaternion.multiplyQuaternions(swing.quaternion, hook.quaternion).invert();
      entry.fill(routine.action === 'lift' ? routine.u : 0);
      spill.visible = pouring && tilt > 0.52 && entry.full > 0;
      if (spill.visible) {
        body.root.worldToLocal(hook.localToWorld(lip.set(-0.16 * side, -0.172, 0)));
        const width = Math.min(1, (tilt - 0.52) * 5, entry.full * 6);
        spill.position.set(lip.x, lip.y / 2, lip.z);
        spill.scale.set(width, lip.y, width);
      }
    });
  };
}
