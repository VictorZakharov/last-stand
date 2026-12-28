// The water carrier's yoke: a beam hollowed to his neck and bound in leather where it lies across his shoulders, a hook at
// each end and a pail on a rope from it, hanging straight down however he bends.
import { type Mesh, Node, Quat, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { hold, seatHeld } from '../../entities/models/hands';
import { reachArm } from '../../entities/models/rig';
import { clamp, damp, smooth } from '../../util';
import { waterFor } from './waterRun';
import type { Carry } from './acts';
import type { Body } from './folk';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { drawWater, emptyWater, filled, pailSurface, pourAngle } from './pailWater';
import { bucket } from './stores';
import { FORK } from './toolStations';
import { bent } from './wares';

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

// A four-part tackle under the sliding grip draws up the back of the pail.
// The bail stays on its hook while the staves turn about the two pins.
function pullLine(beam: Node, mats: CastleMats, side: number, bucket: Node) {
  const eye = new Vec3(side * BEAM.hook, -0.003, -0.058);
  const grip = add(beam, shapes.cylinder(0.029, 0.029, 0.118, 12).rotateZ(Math.PI / 2), mats.leather);
  grip.name = 'sliding grip';
  add(grip, shapes.cylinder(0.017, 0.017, 0.048, 8), mats.iron, 0, 0, -0.032);
  add(beam, shapes.cylinder(0.018, 0.018, 0.05, 8), mats.iron, eye.x, 0, -0.029);
  add(beam, shapes.torus(0.028, 0.006, 6, 12).rotateX(Math.PI / 2), mats.iron, eye.x, eye.y, eye.z).name = 'haul eye';
  // Carry the free end over the pin to the top return on the slider.
  pole(beam, new Vec3(eye.x - 0.027, eye.y, -0.044), new Vec3(eye.x + 0.027, eye.y, -0.044), 0.009, mats.iron);
  bent(beam, [eye, new Vec3(eye.x, 0.01, -0.054), new Vec3(eye.x, 0.015, -0.043),
    new Vec3(eye.x, 0.015, -0.033)], 0.005, mats.sack, 8, 6);
  const haul = add(beam, shapes.cylinder(0.006, 0.006, 1, 6), mats.sack);
  haul.name = 'pail cord';
  const up = new Vec3(0, 1, 0), line = new Vec3();
  const runs = [-1.5, -0.5, 0.5, 1.5].map(s => add(beam, shapes.cylinder(0.004, 0.004, 1, 5).rotateZ(Math.PI / 2),
    mats.sack, 0, 0.01 * s, -0.033));
  // A straight pull from the bottom ring would saw through the staves.
  // Lead it behind a small iron roller above the rear hoop. Only the run
  // above the roller changes length as the bucket turns about its pins.
  for (const run of runs) run.name = 'haul return';
  const guide = new Vec3(0, 0.237, -0.182);
  const knot = add(bucket, shapes.torus(0.014, 0.005, 6, 10).rotateY(Math.PI / 2), mats.iron, 0, 0.095, -0.145);
  knot.name = 'haul ring';
  const hitch = knot.position.clone().add(new Vec3(0, 0, -0.014));
  add(bucket, shapes.sphere(0.009, 7, 5), mats.sack, hitch.x, hitch.y, hitch.z);
  pole(bucket, hitch, guide, 0.006, mats.sack).name = 'rear cord';
  for (const x of [-0.017, 0.017]) {
    pole(bucket, new Vec3(x, 0.218, -0.15), new Vec3(x, guide.y, -0.168), 0.006, mats.iron);
  }
  pole(bucket, new Vec3(-0.024, guide.y, -0.168), new Vec3(0.024, guide.y, -0.168), 0.009, mats.iron)
    .name = 'haul roller';
  const resting = Math.hypot(BEAM.drop + eye.y - guide.y, guide.z - eye.z);
  return () => {
    beam.worldToLocal(bucket.localToWorld(line.copy(guide)));
    const x = YOKE.left.x - (resting - line.distanceTo(eye)) / runs.length;
    grip.position.x = side * x;
    for (const part of runs) {
      part.position.x = side * (x + BEAM.hook) / 2;
      part.scale.x = BEAM.hook - x;
    }
    haul.position.copy(eye).lerp(line, 0.5);
    haul.scale.y = line.sub(eye).length();
    haul.quaternion.setFromUnitVectors(up, line.normalize());
    return grip.position.x;
  };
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
    add(rope, shapes.torus(0.014, 0.004, 5, 12), mats.iron, 0, -0.042, 0).name = 'hanger ring';
    const hook = new Node();
    hook.position.y = 0.442 - BEAM.drop;
    rope.add(hook);
    // Stop at the wrap around the wooden grip. The old rope continued
    // several centimetres below the handle.
    add(hook, shapes.torus(0.018, 0.005, 6, 14).rotateY(Math.PI / 2), mats.sack).name = 'bail wrap';
    pole(rope, new Vec3(0, hook.position.y + 0.018, 0), new Vec3(0, -0.056, 0), 0.007, mats.sack, 6)
      .name = 'hanger cord';
    const bail = new Node(), pins = new Node();
    hook.add(bail);
    bail.position.y = -0.442;
    bail.add(pins);
    pins.position.y = 0.285;
    pins.name = 'pail pins';
    const pail = bucket(pins, mats, 0, -0.285, 0, bail);
    const water = pail.getObjectByName('bucket water') as Mesh;
    // A visit after dark finds the pails already empty on the rack.
    water.visible = false;
    const line = pullLine(beam, mats, side, pail);
    return { rope, pins, surface: pailSurface(water), side, line, full: 0, grip: line(),
      spill: emptyWater(body.root, mats, side, pail), fill: drawWater(body.root, mats, side, water) };
  });
  const across = new Vec3(), grip = new Vec3(), under = new Vec3(), wrist = new Vec3();
  const level = new Quat(), swung = new Quat();
  const swing = new Node();
  const steady = new Vec3(), upright = new Quat();
  let tilt = 0;
  const { j } = body;
  const fists = [body.hands.L, body.hands.R].map((hand) => {
    const palm = new Node();
    palm.name = 'yoke fist';
    hand.vis.parent!.add(palm);
    const [shoulder, elbow] = hand.s > 0 ? [j.shoulderL, j.elbowL] : [j.shoulderR, j.elbowR];
    return { hand, palm, shoulder, elbow, pole: new Vec3(hand.s * 0.38, -1, 0.52) };
  });
  return (t, speed, _deed, dt, routine) => {
    // Brace the yoke against his shoulders before the taps open. Compensate for
    // breathing at the beam, so neither the fists nor the pails detach.
    const brace = routine.action === 'lift' ? smooth(clamp((1 - routine.u) / 0.15, 0, 1))
      : routine.action === 'checkRope' && routine.reach < 0 ? smooth(clamp((routine.u - 0.78) / 0.22, 0, 1)) : 0;
    beam.position.set(0, BEAM.up, BEAM.back);
    tilt = damp(tilt, routine.tilt, 16, dt);
    beam.rotation.set(0, 0, tilt);
    if (brace) {
      j.chest.worldToLocal(body.root.localToWorld(steady.set(0, 1.47, BEAM.back)));
      beam.position.lerp(steady, brace);
      j.chest.getWorldQuaternion(upright).invert().multiply(body.root.getWorldQuaternion(swung));
      beam.quaternion.slerp(upright, brace);
    }
    // Back between the forks, lift clear of their lips, then ease down onto
    // the iron before the hands open. Cancel breathing as the stand takes over.
    const lay = routine.putAway;
    if (lay) {
      const levelled = smooth(clamp(lay * 3, 0, 1));
      const z = BEAM.back + (FORK.back - BEAM.back) * smooth(clamp((lay - 0.25) * 2, 0, 1));
      const y = FORK.y + 0.09 * Math.sin(Math.PI * lay);
      j.chest.worldToLocal(body.root.localToWorld(steady.set(0, y, z)));
      beam.position.lerp(steady, levelled);
      j.chest.getWorldQuaternion(upright).invert().multiply(body.root.getWorldQuaternion(swung));
      beam.quaternion.slerp(upright, levelled);
    }
    beam.updateWorldMatrix(true, false);
    // (what the back and the beam are turned by undone, but for the way he faces: the ropes hang by their own weight)
    beam.getWorldQuaternion(level).invert().multiply(body.root.getWorldQuaternion(swung));
    pails.forEach((entry, k) => {
      const { rope, pins, side } = entry;
      const phase = routine.action === 'tip' && routine.reach === side ? routine.u : 0;
      const angle = pourAngle(phase);
      const wide = (1 - lay) * (1 - brace) * (0.03 + 0.06 * Math.min(1, speed)) * Math.max(0, 1 - 4 * angle);
      swing.rotation.set(Math.sin(t * 4.1 + k) * wide, 0, Math.sin(t * 2.9 + k * 2) * wide * 0.6);
      rope.quaternion.copy(level).multiply(swing.quaternion);
      pins.rotation.x = angle;
      entry.grip = entry.line();
      if (routine.action === 'lift') entry.full = filled(routine.u);
      const circuit = waterFor(body.root);
      if (entry.full > 0) circuit?.pour(side, phase);
      if (phase > 0.66) entry.full = 0;
      entry.surface(entry.full, angle, swing.quaternion);
      entry.fill(routine.action === 'lift' ? routine.u : 0);
      entry.spill(entry.full > 0 ? phase : 0, circuit?.target.site, circuit?.target.water.position.y);
    });
    for (const { hand, palm, shoulder, elbow, pole } of fists) {
      // (hooked over it from before him, the wrist under it)
      const close = (): void => {
        hold(hand, across.set(hand.s, 0, 0).transformDirection(beam.matrixWorld), BEAM.r, under.set(0, -0.85, 0.5).transformDirection(body.root.matrixWorld));
        seatHeld(hand, palm, BEAM.r);
      };
      close();
      // (the arm taken to where the fist's own hollow is on the beam as it stands now: chased a frame behind, it closed on air)
      const joint = hand.vis.parent!;
      const x = pails[hand.s > 0 ? 1 : 0].grip;
      beam.localToWorld(wrist.set(x, 0, 0)).sub(palm.getWorldPosition(grip)).add(joint.getWorldPosition(grip));
      // Ease back to the open-hand elbow bearing as the forks take the weight.
      // A hard switch here moved the elbow 15 cm with a perfectly still fist.
      pole.set(hand.s * (0.38 + 0.17 * lay), -1, 0.52 - 0.97 * lay);
      reachArm(shoulder, elbow, j.P.upperL, j.P.foreL, j.chest.worldToLocal(wrist), pole, 1, 0.06);
      shoulder.updateWorldMatrix(false, true);
      close();
    }
  };
}
