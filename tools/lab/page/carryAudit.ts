// Judge the result after the hand skin, cuff and prop have been placed.
// An arm solver can report zero error before the fingers turn on the handle.
import { bodyShape, capsuleDepth, measureBody, overlaps, type BodyShape } from '../../../src/entities/models/anatomy';
import { fistAxisLocal } from '../../../src/entities/models/hands';
import type { Model } from '../../../src/types';
import { defects, type ArmPose } from './carryLimits';
import { segmentDistance } from './geometry';
import { Quat, Vec3 } from './sceneApi';

export class CarryAudit {
  readonly worst: Record<string, { at: number | string; by: number }> = {};
  readonly failures: Record<string, number> = {};
  readonly first: Record<string, number | string> = {};
  frames = 0;
  canaries = 0;

  private shape?: BodyShape;
  private last?: { hand: Quat; left: Quat; lip: Vec3; axis: Vec3; draw: number };
  current: Record<string, number> = {};

  breakSequence() { this.last = undefined; }

  sample(model: Model, draw: number, at: number | string, canary = false) {
    const j = model.joints!, hands = model.hands!;
    this.current = {};
    const flag = (k: string) => {
      this.failures[k] = (this.failures[k] ?? 0) + 1;
      this.first[k] ??= at;
    };
    const note = (k: string, value: number, high = Infinity) => {
      if (!Number.isFinite(value) || value > high) flag(k);
      this.current[k] = Math.round(value);
      if (!this.worst[k] || Math.abs(value) > Math.abs(this.worst[k].by)) this.worst[k] = { at, by: value };
    };
    const shape = this.shape ??= bodyShape(j, { R: hands.R.vis, L: hands.L.vis });
    const tube = model.carried!.find(node => node.name === 'Sword scabbard')!;
    const grip = model.carried![0];
    const lip = tube.position.clone();
    const axis = new Vec3(0, 1, 0).transformDirection(grip.matrixWorld).applyQuaternion(j.hips.getWorldQuaternion(new Quat()).invert());
    const visible = (side: 'L' | 'R') => j[`hand${side}`].quaternion.clone().multiply(hands[side].vis.quaternion);
    const hand = visible('R'), left = visible('L');
    const now = { hand, left, lip, axis, draw };
    const last = this.last;
    // Frame-to-frame jumps on the draw or return. Subframes in the
    // 240 Hz game study still have to clear the same hard limits.
    if (last && (draw > 0 && draw < 1 || last.draw > 0 && last.draw < 1)) {
      note('turnR', hand.angleTo(last.hand) * 180 / Math.PI, 50);
      note('turnL', left.angleTo(last.left) * 180 / Math.PI, 50);
      note('lipStep', lip.distanceTo(last.lip) * 1000, 100);
      note('axisStep', axis.angleTo(last.axis) * 180 / Math.PI, 40);
    }
    this.last = now;
    note('armInBody', (overlaps(shape).find(o => o.solid === 'belly' || o.solid === 'chest')?.depth ?? 0) * 1000, 5);
    note('lipOffset', lip.distanceTo(new Vec3(0.239, 0.06, 0.068)) * 1000, 225);
    if (draw >= 0.28 && draw < 0.59) {
      const palm = tube.worldToLocal(hands.L.vis.localToWorld(fistAxisLocal(hands.L, 0.038, new Vec3())));
      note('braceGap', Math.hypot(palm.x, palm.z) * 1000, 60);
    }
    if (draw < 0.59) {
      // A late correction of the free shoulder used to pull the
      // seated point out of the case for two frames after release.
      const hilt = tube.worldToLocal(grip.getWorldPosition(new Vec3()));
      const tip = tube.worldToLocal(grip.localToWorld(new Vec3(0, 1.07, 0)));
      note('offAxis', 1000 * Math.max(Math.hypot(hilt.x, hilt.z), Math.hypot(tip.x, tip.z)), 5);
      if (draw < 0.28) note('seated', 1000 * Math.abs(hilt.y + 0.135), 5);
    }
    let depth = 0, closest = '';
    const edge = grip.localToWorld(new Vec3(0, 0.14, 0));
    let from = edge;
    for (let part = 1; part <= 6; part++) {
      const end = grip.localToWorld(new Vec3(0, 0.14 + 0.155 * part, 0));
      for (const solid of shape.solids) {
        const d = capsuleDepth(from, end, 0.022, solid);
        if (d > depth) { depth = d; closest = solid.name; }
      }
      from = end;
    }
    // The left fingers touch leather while it is still in the tube.
    // Test only the exposed part against the arms, including the frame
    // the point clears the lip, and the full length against the torso.
    const exposed = draw < 0.59 ? tube.getWorldPosition(new Vec3()) : from;
    for (const limb of shape.limbs) {
      const a = limb.a.localToWorld(limb.pa.clone()), b = limb.b.localToWorld(limb.pb.clone());
      const d = limb.r + 0.022 - segmentDistance(edge, exposed, a, b);
      if (d > depth) { depth = d; closest = limb.name; }
    }
    note('bladeInBody', depth * 1000, 5);
    if (depth > 0.005) note('in-' + closest, depth * 1000);
    const angles = measureBody(j, { L: hands.L.vis, R: hands.R.vis });
    const fist = model.fists?.find(f => f.hand === 'right');
    const read = (s: 'L' | 'R') => {
      const arm = j[`elbow${s}`], wrist = j[`hand${s}`].getWorldPosition(new Vec3());
      const fore = wrist.clone().sub(arm.getWorldPosition(new Vec3())).normalize();
      const axis = new Vec3(0, -1, 0).transformDirection(hands[s].vis.matrixWorld);
      const closed = s === 'R' && draw >= 0.3;
      const p: ArmPose = {
        flex: angles['wrist' + s + '.flexion'], radial: angles['wrist' + s + '.radial'],
        twist: angles['forearm' + s + '.pronation'], shoulder: angles['shoulder' + s + '.excess'],
        bend: fore.angleTo(axis) * 180 / Math.PI, elbow: angles['elbow' + s + '.flexion'],
        grip: closed ? (fist ? 1000 * Math.hypot(fist.off, fist.along ?? 0) : Infinity) : 0,
      };
      for (const [key, value] of Object.entries(p)) note(s + key, value);
      for (const issue of defects(p, closed)) flag(s + issue);
      if (canary) {
        for (const [issue, change] of [['wrist', { bend: 92, grip: 0 }], ['grip', { grip: 140 }],
          ['forearm', { twist: 160 }], ['arm', { elbow: 170 }]] as const) {
          if (!defects({ ...p, ...change }, true).includes(issue)) throw Error('Missed ' + issue + ' at ' + at);
          this.canaries++;
        }
      }
      return p;
    };
    this.frames++;
    return { R: read('R'), L: read('L') };
  }

  issues() {
    return Object.keys(this.failures).map(k => k + ' at ' + this.first[k]);
  }

  describe() {
    return Object.entries(this.worst).map(([k, v]) => k + '=' + Math.round(v.by) + '@' + v.at).join(' ')
      + ' rejected ' + JSON.stringify(this.failures) + ' ' + this.frames + ' poses, ' + this.canaries + ' controls';
  }
}
