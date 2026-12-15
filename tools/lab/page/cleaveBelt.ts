// Look at the visible arms, independently of where the animation put the
// sword. A prop can be seated perfectly with its owner's hand behind him.
import { bodyShape, overlaps, type BodyShape } from '../../../src/entities/models/anatomy';
import type { Node } from '../../../src/engine/api/index';
import { CarryAudit } from './carryAudit';
import type { Lab } from './lab';
import { Vec3 } from './sceneApi';

export class BeltReview {
  private readonly shape: BodyShape;
  private readonly audit = new CarryAudit();
  private slip = 0;
  private body = 0;
  private bodyAt = '';
  private tube = 0;
  private tubeAt = '';
  private last?: Vec3;
  private crossings: number[] = [];
  private marks: string[] = [];
  private previous = '';

  constructor(lab: Lab, private readonly tubeNode: Node) {
    const hands = lab.model.hands!;
    this.shape = bodyShape(lab.joints, { L: hands.L.vis, R: hands.R.vis });
  }

  sample(lab: Lab, frame: number, lane: string) {
    const j = lab.joints, draw = lab.player.sword!.drawn;
    const name = lane + ' ' + frame + 'f';
    this.audit.sample(lab.model, draw, name, true);
    const { turnR, Rtwist, Rflex, Rradial, Relbow, axisStep } = this.audit.current;
    const stamp = name + ' turn/flex/radial/elbow ' + [Rtwist, Rflex, Rradial, Relbow].join('/');
    if (turnR > 30) this.marks.push('Wrist ' + turnR + '°, prop ' + axisStep + '°, ' + this.previous + ' to ' + stamp);
    this.previous = stamp;
    // A drawn hand has left the case. Keep checking its joints and
    // grip through the attack, but don't count it as another reach.
    if (draw === 1) { this.last = undefined; return; }
    if (draw >= 0.3) {
      const fist = lab.model.fists?.find(f => f.hand === 'right');
      if (!fist) throw Error('no fist on the drawn Sword');
      this.slip = Math.max(this.slip, fist.off);
    }
    const deep = overlaps(this.shape).find(o => o.solid === 'belly' || o.solid === 'chest');
    if (deep && deep.depth > this.body) {
      this.body = deep.depth;
      this.bodyAt = name + ' ' + deep.limb + ' in ' + deep.solid;
    }
    const wrist = j.spine.worldToLocal(j.handR.getWorldPosition(new Vec3()));
    if (this.last && this.last.x * wrist.x <= 0 && this.last.x !== wrist.x) {
      const p = this.last.clone().lerp(wrist, -this.last.x / (wrist.x - this.last.x));
      this.crossings.push(p.z);
    }
    this.last = wrist;
    if (lane === 'still' && draw > 0 && draw < 0.45 && Number.isInteger(frame)) {
      const elbow = j.spine.worldToLocal(j.elbowR.getWorldPosition(new Vec3()));
      const grip = j.spine.worldToLocal(lab.model.carried![0].getWorldPosition(new Vec3()));
      const xyz = (p: Vec3) => [p.x, p.y, p.z].map(n => Math.round(n * 100)).join('/');
      this.marks.push(name + ' elbow ' + xyz(elbow) + ' wrist ' + xyz(wrist) + ' grip ' + xyz(grip));
    }
    // While the free hand hangs and swings it must clear the case.
    // During a draw the left palm deliberately takes hold at the lip.
    if (draw > 0) return;
    for (const limb of this.shape.limbs) {
      if (limb.name !== 'forearm L' && limb.name !== 'hand L') continue;
      const a = this.tubeNode.worldToLocal(limb.a.localToWorld(limb.pa.clone()));
      const b = this.tubeNode.worldToLocal(limb.b.localToWorld(limb.pb.clone()));
      for (let i = 0; i <= 10; i++) {
        const p = a.clone().lerp(b, i / 10);
        const y = Math.min(0.94, Math.max(0, p.y));
        const r = Math.max(0.035, 0.056 - y * 0.018);
        const d = limb.r - Math.hypot(Math.max(0, Math.abs(p.x) - r), p.y - y, Math.max(0, Math.abs(p.z) - r / 2));
        if (d > this.tube) { this.tube = d; this.tubeAt = name + ' ' + limb.name; }
      }
    }
  }

  report(rows: string[], problems: string[], canary: boolean) {
    const across = (z: number) => z > 0.2;
    rows.push(...this.marks, 'Belt: arm in torso ' + Math.round(this.body * 1000) + 'mm ' + this.bodyAt
      + ', free arm in case ' + Math.round(this.tube * 1000) + 'mm ' + this.tubeAt
      + ', grip error ' + Math.round(this.slip * 1000) + 'mm, wrist across spine at '
      + this.crossings.map(z => Math.round(z * 100)).join('/') + 'cm forward');
    rows.push('Carry audit ' + this.audit.describe());
    for (const issue of this.audit.issues()) problems.push('invalid carry ' + issue);
    if (!this.audit.frames || canary && this.audit.canaries !== this.audit.frames * 8) problems.push('missing arm audit');
    if (this.slip > 0.01) problems.push('handle left the right hand');
    if (this.body > 0.005 || this.tube > 0.005) problems.push('arm through torso or scabbard');
    if (this.crossings.length < 4 || !this.crossings.every(across)) problems.push('draw or return missed front of waist');
    if (canary && (across(-0.2) || across(0.05))) problems.push('missed reach from behind');
  }
}
