// Nell grips the hem underneath. That face becomes the top of the folded sheet.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { pinch, poseHand } from '../../entities/models/hands';
import { clamp, smooth, TAU } from '../../util';
import type { Body, Doing } from './folk';
import { palm, restOn } from './handwork';
import type { Routine } from './routine';

const ease = (t: number) => smooth(clamp(t, 0, 1));
const seat = -0.23 - 0.066, face = -0.014;
const vertical = new Vec3(0, 1, 0);

export class Linen {
  private readonly left = new Vec3();
  private readonly right = new Vec3();
  private readonly forward = new Vec3();
  private readonly pad = { at: new Vec3(), normal: new Vec3() };
  private previous = 1;
  private start = 0;
  private readonly fold: Node;

  constructor(fold: Node) { this.fold = fold; }

  reach(body: Body, { action, u }: Routine, doing: Doing): boolean {
    if (action !== 'fold' && action !== 'press' && action !== 'dust' && action !== 'smooth' && action !== 'pin') return false;
    const { fold, left, right, pad } = this;
    const arc = Math.sin(Math.PI * u), wave = Math.sin(TAU * u);
    if (action === 'fold') {
      // Returning to a bundle, open it by hand before making a fresh crease.
      if (u < this.previous) this.start = fold.rotation.z;
      this.previous = u;
      fold.rotation.z = this.start + (0.31 - this.start) * ease((u - 0.09) / 0.23)
        + (Math.PI - 0.31) * ease((u - 0.36) / 0.4);
    }
    fold.localToWorld(pad.at.set(0.14, face, -0.14));
    pad.normal.set(0, -1, 0).transformDirection(fold.matrixWorld);
    this.forward.set(0, 0, 1).transformDirection(fold.matrixWorld);
    doing.look = pad.at;
    doing.lean = 0.36;
    doing.turn = -0.19 * (1 - Math.cos(fold.rotation.z));
    const scale = body.root.scale.x * body.hands.L.vis.scale.x;
    const width = action === 'smooth' ? 0.052 * arc : 0;
    const depth = action === 'press' ? 0.086 * arc : action === 'smooth' ? 0.05 * arc : 0;
    left.set(0.104 - width, face - 0.041 * scale, seat + depth);
    right.set(0.205 + width, face - 0.041 * scale, seat + depth);
    if (action === 'fold') {
      left.x += 0.065 * (1 - ease((u - 0.78) / 0.2));
      // Approach from outside the rim, the hand above a finished fold or beneath a fresh hem.
      const approach = 1 - ease(u / 0.1);
      left.z -= 0.089 * approach;
      if (!this.start) left.z -= 0.046 * (1 - ease((u - 0.22) / 0.1));
      left.y -= (this.start ? 0.11 : -0.088) * approach;
      // Lift the other hand clear as the moving layer comes over the lower one.
      const clear = (this.start ? 1 - ease((u - 0.19) / 0.13) : 0)
        + ease((u - 0.48) / 0.14) * (1 - ease((u - 0.76) / 0.15));
      const top = ease((u - 0.74) / 0.15);
      fold.parent!.localToWorld(right.set(-0.205 - 0.085 * clear, fold.position.y + 0.047 + 0.004 * top + 0.12 * clear,
        fold.position.z + seat - 0.056 * clear));
    } else {
      if (action === 'dust') {
        left.x += 0.049 * wave;
        left.z += 0.088 * arc;
        right.x += 0.036 * arc;
      } else if (action === 'pin') {
        left.y -= 0.045 * wave ** 2;
        left.z += 0.045 * arc;
        right.z -= 0.034 * arc;
      }
      fold.localToWorld(right);
    }
    doing.left = body.root.worldToLocal(fold.localToWorld(left));
    doing.right = body.root.worldToLocal(right);
    return true;
  }

  hands(body: Body, { action, u }: Routine): void {
    const { L, R } = body.hands;
    const { pad, forward } = this;
    if (action === 'fold' && u < 0.78) {
      pinch(L, 0.041, 0.013, 0.066);
      palm(L, forward, pad.normal, 1);
    } else if (action === 'pin') {
      poseHand(L, 0.56, 0.12);
      palm(L, forward, pad.normal, 1);
    } else restOn(L, forward, pad);
    if (action === 'fold' && u < 0.83) {
      poseHand(R, 0.13, 0.13);
      palm(R, forward, vertical, 1);
    } else restOn(R, forward, pad);
  }
}
