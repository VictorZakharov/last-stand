// Nell grips the hem underneath. That face becomes the top of the folded sheet.
import { Vec3, type Node } from '../../engine/api/index.ts';
import { pinch, poseHand } from '../../entities/models/hands';
import { clamp, damp, smooth, TAU } from '../../util';
import type { Body, Doing } from './folk';
import { palm, restOn } from './handwork';
import { LinenPin } from './linenPin';
import type { Routine } from './routine';

const ease = (t: number) => smooth(clamp(t, 0, 1));
const seat = -0.23 - 0.066, face = -0.014;
const vertical = new Vec3(0, 1, 0);

export class Linen {
  private readonly left = new Vec3();
  private readonly right = new Vec3();
  private readonly forward = new Vec3();
  private readonly gaze = new Vec3();
  private readonly pad = { at: new Vec3(), normal: new Vec3() };
  private previous = 1;
  private start = 0;
  private readonly fold: Node;
  private readonly pin: LinenPin;
  private pinning = false;
  private progress = 0;
  private paused = false;
  private laid = 0;
  private pickup = 0;

  get recovering(): boolean { return this.pickup > 0; }

  get occupied(): boolean {
    const angle = this.fold.rotation.z;
    return this.pin.engaged || (angle > 0.01 && angle < Math.PI - 0.01);
  }

  constructor(fold: Node) {
    this.fold = fold;
    this.pin = new LinenPin(fold.parent!);
  }

  reach(body: Body, { action, u: phase }: Routine, doing: Doing, dt: number): boolean {
    const { fold, left, right, pad } = this;
    // A caller can interrupt either lift. Let the loose sheet settle and keep the pin in hand
    // as she turns to face them. The work clock waits for her to face the table again.
    this.paused = !action && (this.occupied || this.recovering);
    if (this.paused) {
      if (!this.pinning) {
        this.laid = fold.rotation.z < Math.PI / 2 ? 0 : Math.PI;
        fold.rotation.z = damp(fold.rotation.z, this.laid, 12, dt);
        this.pickup = 1.42;
        return false;
      }
      // The clock must wait for the wrist on either side of the transfer.
      // Resuming one frame before pickup used to pull the pin to her hip.
      this.pickup = 0.6;
      doing.left = left.set(0.21, 1.19, 0.3);
      doing.right = right.set(-0.22, 1.1, 0.23);
      this.forward.set(0, 0, 1).transformDirection(body.root.matrixWorld);
      return true;
    }
    if (action !== 'fold' && action !== 'press' && action !== 'dust' && action !== 'smooth' && action !== 'pin') return false;
    if (action === 'fold') {
      // Returning to a bundle, open it by hand before making a fresh crease.
      if (phase < this.previous) this.start = fold.rotation.z;
      this.previous = phase;
    }
    const returning = action === 'fold' && this.start > 3.12;
    const u = this.progress = returning ? Math.max(0, (phase - 0.32) / 0.68) : phase;
    const arc = Math.sin(Math.PI * u), wave = Math.sin(TAU * u);
    this.pinning = action === 'pin' || (returning && phase < 0.32);
    if (action === 'fold') {
      fold.rotation.z = this.start + (0.31 - this.start) * ease((u - 0.09) / 0.23)
        + (Math.PI - 0.31) * ease((u - 0.36) / 0.4);
      if (this.recovering && !this.pinning) {
        // Give the arm time to come back from rest before lifting the hem again.
        this.pickup = Math.max(0, this.pickup - dt);
        fold.rotation.z += (this.laid - fold.rotation.z) * ease(this.pickup / 0.92);
      }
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
    if (this.pinning) {
      this.pickup = Math.max(0, this.pickup - dt);
      fold.localToWorld(left);
      fold.parent!.worldToLocal(left);
      const reach = this.pin.reach(returning ? 1 - phase / 0.32 : u, left, scale);
      doing.turn += 0.58 * reach;
      doing.lean += 0.085 * reach;
      doing.look = fold.parent!.localToWorld(this.gaze.copy(left));
      fold.parent!.localToWorld(left);
      fold.localToWorld(right);
    } else if (action === 'fold') {
      left.x += 0.065 * (1 - ease((u - 0.78) / 0.2));
      // Approach from outside the rim, the hand above a finished fold or beneath a fresh hem.
      const approach = Math.max(1 - ease(u / 0.1), ease((this.pickup - 0.92) / 0.5));
      const under = this.recovering ? !this.laid : !this.start;
      left.z -= 0.089 * approach;
      if (under) left.z -= 0.046 * (1 - ease((fold.rotation.z - 0.16) / 0.15));
      left.y += (under ? 0.088 : -0.11) * approach;
      // Lift the other hand clear as the moving layer comes over the lower one.
      const clear = (this.start ? 1 - ease((u - 0.19) / 0.13) : 0)
        + ease((u - 0.48) / 0.14) * (1 - ease((u - 0.76) / 0.15));
      const top = ease((u - 0.74) / 0.15);
      fold.parent!.localToWorld(right.set(-0.205 - 0.085 * clear, fold.position.y + 0.047 + 0.004 * top + 0.12 * clear,
        fold.position.z + seat - 0.056 * clear));
      fold.localToWorld(left);
    } else {
      if (action === 'dust') {
        left.x += 0.049 * wave;
        left.z += 0.088 * arc;
        right.x += 0.036 * arc;
      }
      fold.localToWorld(left);
      fold.localToWorld(right);
    }
    doing.left = body.root.worldToLocal(left);
    doing.right = body.root.worldToLocal(right);
    // Clear the edge before reaching over a bundle left pinned on the last round.
    if (returning && phase < 0.06) {
      const lift = 1 - ease(phase / 0.06);
      left.y += 0.16 * lift;
      left.z -= 0.085 * lift;
      right.y += 0.11 * lift;
    }
    return true;
  }

  hands(body: Body, { action }: Routine): void {
    const { L, R } = body.hands;
    const { pad, forward, progress: u } = this;
    if (this.pinning) this.pin.hold(L, forward, this.recovering);
    else if (action === 'fold' && u < 0.78) {
      pinch(L, 0.041, 0.013, 0.066);
      palm(L, forward, pad.normal, 1);
    } else restOn(L, forward, pad);
    if (this.paused) poseHand(R, 0.32, 0.13);
    else if (action === 'fold' && !this.pinning && u < 0.83) {
      poseHand(R, 0.13, 0.13);
      palm(R, forward, vertical, 1);
    } else restOn(R, forward, pad);
  }
}
