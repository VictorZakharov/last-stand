import { Vec3, type Node } from '../../src/engine/api/index.ts';
import type { Body } from '../../src/world/castle/folk';

/** Compare wrist travel on alternate steps, relative to each shoulder.
 * A stationary arm, a one-sided gait or swinging with the same-side foot
 * should all fail, even if a turning torso happens to move both hands. */
export function stairHands(body: Node) {
  const { j, gait } = body.userData.motionRig as Body;
  const point = new Vec3();
  const z = (joint: Node) => body.worldToLocal(joint.getWorldPosition(point)).z;
  const steps = [0, 1].map(() => ({ count: 0, left: 0, right: 0 }));
  return {
    sample() {
      const stride = z(j.ankleL) - z(j.ankleR);
      if (gait.speed < 0.49 || Math.abs(stride) < 0.19) return;
      const row = steps[Number(stride < 0)];
      row.count++;
      row.left += z(j.handL) - z(j.shoulderL);
      row.right += z(j.handR) - z(j.shoulderR);
    },
    report(label: string, measured: string[], faults: string[], spear = false) {
      const [a, b] = steps;
      const left = b.left / b.count - a.left / a.count;
      const right = a.right / a.count - b.right / b.count;
      measured.push(label + ' opposite swing ' + left.toFixed(3) + (spear ? '' : '/' + right.toFixed(3))
        + ' m on ' + a.count + '/' + b.count + ' frames');
      if (!(a.count > 8 && b.count > 8 && left > 0.095 && (spear || right > 0.095)))
        faults.push(label + ' stair arm swing');
    },
  };
}
