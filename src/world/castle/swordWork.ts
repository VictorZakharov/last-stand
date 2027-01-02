// Bram keeps his left hand closed around the hilt. The cloth follows the flat of the blade.
import { Mat4, Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { fistReach, hold, poseHand, seatHeld } from '../../entities/models/hands';
import { clamp, smooth, TAU } from '../../util';
import type { Body, Doing } from './folk';
import { palm, restOn } from './handwork';
import { riderPeg, RIDERS } from './ridersPlaces';
import type { Routine } from './routine';
import { PAD } from './toolStations';

const ease = (u: number) => smooth(clamp(u, 0, 1));
const side = new Vec3(0.32, 1.158, 0.178);
const low = new Vec3(0.013, -1, 0.114).normalize();
const belt = new Vec3(-0.186, 0.98, 0.157);
const down = new Vec3(0.24, -0.79, 0.56).normalize(), out = new Vec3(0, 0.56, 0.79).normalize();
const grip = 0.014;
const palmCentre = 0.114;

export class SwordWork {
  private readonly sword: Node;
  private readonly cloth: Node;
  private readonly hilt = new Vec3();
  private readonly direction = new Vec3();
  private readonly elbow = new Vec3();
  private readonly left = new Vec3();
  private readonly right = new Vec3();
  private readonly gaze = new Vec3();
  private readonly across = new Vec3();
  private readonly normal = new Vec3();
  private readonly forward = new Vec3();
  private readonly pad = { at: new Vec3(), normal: new Vec3() };
  private readonly frame = new Mat4();
  private readonly rotation = new Quat();
  private readonly inverse = new Quat();
  private readonly hanging = new Quat();
  private taken = 0;
  private wiping = false;
  private testing = 0;
  private pointing = 0;
  /** Finish bringing the blade to his side before leaving the bench for a change of shift. */
  occupied = false;

  constructor(body: Body) {
    this.sword = body.root.getObjectByName('polished sword')!;
    this.cloth = body.root.getObjectByName('oiling cloth')!;
  }

  reach(body: Body, routine: Routine, doing: Doing): void {
    const { action, reach, u } = routine;
    const { direction, hilt, elbow, left, right, gaze, normal, forward } = this;
    const held = Math.min(u, 1 - u);
    const arc = Math.sin(TAU * u);
    if (action === 'warm') {
      const heat = ease(held / 0.26);
      doing.right = right.set(-0.23 + 0.13 * heat, 1.01 + heat * (0.106 + 0.045 * arc), 0.2 + 0.4 * heat);
      doing.lean = 0.21 * heat;
      doing.look = body.root.localToWorld(gaze.set(0, 0.91, 1.33));
    }
    this.pointing = action === 'point' ? ease(held / 0.12) : 0;
    if (this.pointing) {
      // Look down the row of empty places with a short pause at each nameplate.
      const count = RIDERS * clamp((u - 0.12) / 0.76, 0, 1);
      const place = Math.min(RIDERS - 1, Math.floor(count) + ease((count % 1 - 0.49) / 0.51));
      doing.look = riderPeg(place, gaze);
      body.root.worldToLocal(right.copy(gaze));
      const pan = right.x / right.z;
      doing.turn = 0.44 * pan * this.pointing;
      doing.right = right.set(-0.178 + 0.41 * pan, 1.48, 0.505).lerp(belt, 1 - this.pointing);
    }
    const wipe = this.wiping = action === 'polish' || action === 'hone';
    const bench = wipe || (action === 'test' && reach > 0.2) || (action === 'sight' && reach < 0.2);
    const inspect = action === 'sight' || action === 'weigh';
    const high = inspect ? ease(held / 0.27) : 0;
    const ready = action === 'polish' ? ease(u / 0.13) : action === 'hone' && reach < 0.2
      ? ease((1 - u) / 0.13) : bench ? 1 : inspect || action === 'test' ? ease(held / 0.26) : 0;
    this.occupied = ready > 0 || this.taken > 0;
    // Support the hilt close to the ribs. Let the weight of the blade lower its
    // point towards the bench and lift it only to sight down the edge.
    hilt.set(0.285, 1.27, 0.446);
    direction.set(-1, -0.37, 0.042);
    if (inspect) {
      const check = action === 'sight';
      hilt.set(0.285 - (check ? 0.21 : 0.09) * high, 1.27 + high * (check ? 0.24 : 0.042 * arc), 0.446 - 0.071 * high);
      direction.set(-1 + (check ? 0.95 : 0.77) * high, -0.37 + (check ? 0.042 * arc + 0.282 : 0.145 * arc + 0.12) * high, 0.042 + 0.91 * high);
      // Leave his sight line clear. The right hand drops to his hip after putting the cloth away.
      doing.right = right.set(-0.194 - 0.084 * high, 1.09 - 0.126 * high, 0.212 - 0.098 * high);
    }
    this.testing = action === 'test' ? ease(held / 0.29) : 0;
    hilt.x -= (reach > 0.2 ? 0.074 : 0.21) * this.testing;
    hilt.z += 0.041 * this.testing;
    hilt.lerp(side, 1 - ready);
    direction.normalize().lerp(low, 1 - ready).normalize();
    // Lead the lift with the point, clear of the advancing knee before the hilt comes in.
    direction.z += 0.079 * Math.sin(Math.PI * ready);
    direction.normalize();
    // Lift the point clear of his knee before bringing the blade over the bench.
    // Set the flat onto both pads together, reversing this arc on his return.
    const lay = routine.putAway;
    if (lay) {
      const lift = ease(lay / 0.65), lower = ease((lay - 0.57) / 0.43);
      hilt.set(0.34, 1.268, 0.377).lerp(side, 1 - lift)
        .lerp(gaze.set(PAD.x, PAD.y, PAD.z), lower);
      direction.set(-1, 0, 0).lerp(low, 1 - lift);
      direction.z += 0.08 * Math.sin(Math.PI * lift);
      direction.normalize();
      doing.gripped = true;
    }
    this.across.set(0, 1, 0).cross(direction).normalize().negate();
    normal.crossVectors(this.across, direction).normalize();
    forward.copy(this.across).negate();
    this.rotation.setFromRotationMatrix(this.frame.makeBasis(this.across, direction, normal));
    if (ready) {
      doing.look = body.root.localToWorld(gaze.copy(hilt).addScaledVector(direction, inspect ? 0.78 : 0.09));
      doing.lean *= 0.65;
    }
    if (this.testing) {
      // Press the near arm of the crossguard, then check the peened end of the tang by the hooks.
      const guard = reach > 0.2;
      // Approach the pommel diagonally across the chest. The index still
      // lands on the peen without having to fold the wrist back to reach it.
      forward.addScaledVector(direction, guard ? -0.58 : -0.83).normalize();
      right.copy(hilt).addScaledVector(direction, guard ? 0.09 : -0.09)
        .addScaledVector(this.across, guard ? 0.054 : 0).addScaledVector(normal, guard ? 0.013 : 0.022);
      doing.look = body.root.localToWorld(gaze.copy(right));
      const scale = body.hands.R.vis.scale.x;
      right.addScaledVector(normal, 0.043 * scale).addScaledVector(forward, -0.194 * scale);
      right.addScaledVector(this.pad.normal.crossVectors(forward, normal), 0.016 * scale);
      right.lerp(belt, 1 - this.testing).y += 0.112 * Math.sin(Math.PI * this.testing) + 0.11 * (1 - this.testing);
      doing.right = right;
      doing.turn = 0.31 * this.testing;
      doing.lean = 0.135 * this.testing;
      doing.gripped = true;
    } else if (wipe) {
      const pass = 0.5 - 0.5 * Math.cos(clamp((u - 0.14) / 0.72, 0, 1) * TAU * 2);
      const along = action === 'polish' ? 0.19 + 0.49 * pass
        : reach > 0.2 ? 0.58 + 0.16 * pass : 0.177 + 0.111 * pass;
      const amount = ease((held - 0.02) / 0.11);
      this.taken = ease(held / 0.022);
      right.copy(hilt).addScaledVector(direction, along).addScaledVector(normal, 0.018);
      right.lerp(belt, 1 - amount).y += 0.064 * Math.sin(Math.PI * amount);
      doing.look = body.root.localToWorld(gaze.copy(right));
      // Unfold the cloth as it leaves the belt, before raising the elbow.
      const unfold = ease(amount / 0.46);
      forward.lerp(down, 1 - unfold).normalize();
      normal.lerp(out, 1 - unfold).normalize();
      right.addScaledVector(normal, 0.012 + 0.041 * body.hands.R.vis.scale.x)
        .addScaledVector(forward, -palmCentre * body.hands.R.vis.scale.x);
      doing.right = right;
      doing.lean = 0.16;
      doing.turn = 0.12 * (1 - 2 * pass);
      doing.gripped = true;
    } else this.taken = 0;
    direction.transformDirection(body.root.matrixWorld);
    elbow.set(0.31, -0.35 - 0.42 * high, -1).transformDirection(body.root.matrixWorld);
    fistReach(body.hands.L, direction, elbow, grip, left);
    body.root.localToWorld(hilt);
    left.negate().add(hilt);
    doing.left = body.root.worldToLocal(left);
  }

  belt(body: Body): void {
    const { cloth } = this;
    cloth.position.copy(belt).y -= body.j.P.hipY;
    body.root.worldToLocal(body.j.hips.localToWorld(cloth.position));
    body.root.getWorldQuaternion(this.inverse).invert();
    body.j.hips.getWorldQuaternion(cloth.quaternion).premultiply(this.inverse);
  }

  hands(body: Body): void {
    const { sword, cloth, direction, elbow, inverse, rotation, normal, forward, taken, pad } = this;
    body.j.handL.getWorldQuaternion(inverse).invert();
    sword.quaternion.copy(rotation).premultiply(body.root.getWorldQuaternion(this.hanging)).premultiply(inverse);
    hold(body.hands.L, direction, grip, elbow);
    seatHeld(body.hands.L, sword, grip);
    // Return the fold to the leather belt before taking his hand away.
    this.belt(body);
    if (this.pointing) {
      const hand = body.hands.R, index = hand.f[0].j;
      poseHand(hand, 0.81, 0.11);
      for (const joint of index) joint.rotation.set(0, 0, 0);
      // Aim from the knuckle. A line from the wrist misses by the width of the finger fan.
      for (let pass = 0; pass < 2; pass++) {
        forward.copy(this.gaze).sub(index[0].getWorldPosition(pad.at)).normalize();
        pad.normal.set(0, 1, 0).addScaledVector(forward, -forward.y);
        palm(hand, forward, pad.normal, this.pointing);
      }
    }
    if (this.testing) {
      pad.at.copy(this.gaze);
      pad.normal.copy(normal).transformDirection(body.root.matrixWorld);
      restOn(body.hands.R, forward.transformDirection(body.root.matrixWorld), pad, this.testing);
    }
    if (!this.wiping) return;
    const scale = body.hands.R.vis.scale.x;
    pad.at.copy(this.right).addScaledVector(forward, palmCentre * scale).addScaledVector(normal, -0.041 * scale);
    body.root.localToWorld(pad.at);
    pad.normal.copy(normal).transformDirection(body.root.matrixWorld);
    forward.transformDirection(body.root.matrixWorld);
    restOn(body.hands.R, forward, pad, taken);
    // Seat the fold on the posed hand even during the lift and return.
    const hand = body.hands.R.vis;
    body.root.worldToLocal(hand.localToWorld(this.gaze.set(0, -palmCentre, -0.041 - 0.012 / scale)));
    cloth.position.lerp(this.gaze, taken);
    cloth.quaternion.slerp(hand.getWorldQuaternion(this.hanging).premultiply(inverse), taken);
  }
}
