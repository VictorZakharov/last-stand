// Measure the thumb, index and middle pads around the pen shaft in the pen's own frame.
import { Vec3, type Node } from '../../src/engine/api/index.ts';
import type { Hand } from '../../src/entities/models/hands';

export function writingGrip(writer: Node, pen: Node) {
  const hand: Hand = writer.userData.motionRig.hands.R;
  const fingers = [hand.thumb, hand.f[0], hand.f[1]];
  const point = new Vec3(), last = new Vec3(), scale = new Vec3();
  let frames = 0, gap = 0, where = '', step = 0, when = '', count = 0;
  return {
    sample(held: boolean) {
      const { action, phase } = writer.userData;
      pen.localToWorld(point.set(0, -0.27, 0));
      const move = point.distanceTo(last);
      if (frames++ && move > step) {
        step = move;
        when = action + '@' + phase.toFixed(3);
      }
      last.copy(point);
      if (!held) return;
      count++;
      for (const [i, finger] of fingers.entries()) {
        const joint = finger.j[2];
        pen.worldToLocal(joint.localToWorld(point.set(0, -finger.len[2], 0)));
        const error = Math.abs(Math.hypot(point.x, point.z) - finger.r * scale.setFromMatrixScale(joint.matrixWorld).x / pen.scale.x - 0.003);
        const miss = Math.max(error, 0.045 - point.y, point.y - 0.12);
        if (miss > gap) {
          gap = miss;
          where = ['thumb', 'index', 'middle'][i] + ' ' + action + '@' + phase.toFixed(3);
        }
      }
    },
    report(measured: string[], faults: string[]) {
      measured.push(`Quill tripod ${count} frames, pad error ${gap.toFixed(4)} at ${where}, feather step ${step.toFixed(3)} at ${when}`);
      if (count < 90 || gap > 0.004 || !isFinite(gap)) faults.push('Loose quill grip');
      if (writer.name === 'castle castellan' && step > 0.055) faults.push('Quill jumped during pickup or return');
    },
  };
}
