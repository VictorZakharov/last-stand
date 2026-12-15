// A lone Sword rides on the left hip. The belt swivel brings the mouth
// round to the free hand. The same slide runs backwards on a quick redraw.
import { Mat4, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { solveArm } from './armIK';
import type { BodyShape } from './anatomy';
import { fistReach, type Hand } from './hands';
import type { Joints } from './rig';
import { lathe, Sculpt } from './shapes';
import type { WeaponMaterials } from './weapons';
import { tunable } from '../../core/tuning';

const path = tunable('swordCarry', { forward: 0.335, lift: 0.115, arc: 0.07, offer: 0.106, pole: 1,
  swivel: 0.46, pull: 0.005, roll: 0.64, out: 0.56 });

const ease = (v: number, lo: number, hi: number) => smooth(clamp((v - lo) / (hi - lo), 0, 1));
const up = new Vec3(0, 1, 0);
const flip = new Quat().setFromAxisAngle(up, Math.PI);
const mount = new Quat().setFromAxisAngle(up, Math.PI / 2);

export class SwordCarry {
  readonly tube = new Node();
  private readonly from = new Vec3();
  private readonly turn = new Quat();
  private readonly fit = new Quat();
  private readonly turnWorld = new Quat();
  private follow = 0;
  private readonly basis = new Mat4();
  private pinned = false;
  private slide = 0;
  private contact = 0;
  private readonly along = new Vec3();
  private readonly across = new Vec3();
  private readonly normal = new Vec3();
  private readonly wrist = new Vec3();
  private readonly pole = new Vec3();
  readonly palm = new Vec3();
  readonly caseBody = { a: new Vec3(), b: new Vec3(0, 0.94, 0), ra: 0.045, rb: 0.025 };
  approach = 0;
  get reaching() { return this.approach > 0 && this.contact > 0; }
  get gripping() { return this.approach === 1 && this.contact > 0; }
  get clear() { return this.pinned && this.contact < 1; }
  readonly point = new Vec3();
  readonly way = new Vec3();
  readonly brace = new Vec3();
  readonly left = new Vec3();
  readonly elbow = new Vec3(-1, -0.6, -0.22);
  readonly other = new Vec3(0.7, -1, -0.35);
  hold = 0;
  steady = 0;
  free = 0;

  constructor(private readonly j: Joints, private readonly grip: Node, m: WeaponMaterials) {
    const tube = this.tube;
    tube.name = 'Sword scabbard';
    tube.visible = false;
    j.hips.add(tube);
    const w = new Sculpt('warrior-scabbard');
    // Flatten the leather tube around the blade. Recess the lip and
    // pick out the stitching, two belt bands and the shoe in warm metal.
    w.add(lathe([[0.047, 0.019], [0.056, 0.021], [0.055, 0.24], [0.039, 0.85],
      [0.022, 0.934], [0.002, 0.954]], 12), m.leatherDark, tube, undefined, undefined, [1, 1, 0.5]);
    w.add(shapes.box(0.043, 0.105, 0.086), m.leather, tube, [0, 0.096, -0.037]);
    for (const y of [0.014, 0.115, 0.158]) {
      w.add(shapes.cylinder(0.061, 0.061, y < 0.02 ? 0.028 : 0.013, 12), m.brass, tube, [0, y, 0], undefined, [1, 1, 0.5]);
    }
    w.add(lathe([[0.042, 0.85], [0.04, 0.88], [0.024, 0.947], [0.006, 0.97]], 12), m.brass, tube,
      undefined, undefined, [1, 1, 0.52]);
    w.add(shapes.box(0.007, 0.69, 0.005), m.leather, tube, [0, 0.51, 0.024], [-0.012, 0, 0]);
    w.build();
  }

  // The grip is also the source of the skill and lab markers. Keep
  // them with the visible mesh and restore its palm offset before IK.
  release() {
    if (!this.pinned) return;
    this.grip.position.copy(this.from);
    this.grip.quaternion.copy(this.turn);
    this.pinned = false;
  }

  pose(draw: number | undefined) {
    this.tube.visible = draw !== undefined;
    this.hold = this.steady = this.free = this.contact = this.follow = 0;
    this.approach = 0;
    if (draw === undefined) return;
    const swivel = ease(draw, 0.18, 0.59) * (1 - ease(draw, 0.59, 1));
    this.approach = clamp(draw / 0.28, 0, 1);
    const offer = ease(draw, 0, 0.25) * (1 - ease(draw, 0.34, 0.6));
    this.tube.position.set(0.239, 0.06, 0.068 + path.offer * offer + path.pull * swivel);
    const y = this.along.set(0.17 + 0.54 * swivel, -0.64 + 0.12 * swivel, -0.76 + path.swivel * swivel).normalize();
    const z = this.normal.set(1, 0, 0).addScaledVector(y, -y.x).normalize();
    this.tube.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.across.crossVectors(y, z), y, z));
    this.slide = 0.135 + 0.955 * ease(draw, 0.3, 0.59);
    this.contact = 1 - ease(draw, 0.59, 0.67);
    this.follow = 1 - ease(draw, 0.9, 1);
    this.free = 1 - ease(draw, 0.22, 0.3);
    this.hold = ease(draw, 0, 0.21) * (1 - ease(draw, 0.69, 1));
    this.steady = ease(draw, 0.03, 0.28) * (1 - ease(draw, 0.72, 0.98));
    if (!this.hold) return;
    // The tip must first clear the mouth. Then the forearm unfolds
    // out in front of the body before relaxing beside the right hip.
    const open = ease(draw, 0.59, 0.97);
    this.point.copy(this.tube.position).addScaledVector(y, -this.slide);
    this.point.lerp(this.across.set(-path.out, 0.24, 0.45), open);
    this.way.copy(y);
    this.brace.copy(this.tube.position).addScaledVector(y, 0.115);
    this.left.copy(y).negate();
    const hip = this.j.hips;
    hip.localToWorld(this.point);
    hip.localToWorld(this.brace);
    this.way.transformDirection(hip.matrixWorld);
    this.left.transformDirection(hip.matrixWorld);
    // Join the live low pose by a downward arc. Interpolating the
    // fitted wrist rotations spun the point sideways in a single frame.
    if (open) {
      this.across.set(0, 1, 0).transformDirection(this.grip.matrixWorld);
      this.way.lerp(this.across, open);
      this.way.addScaledVector(this.normal.set(0, 0, 1).transformDirection(this.j.root.matrixWorld), 0.45 * Math.sin(Math.PI * open));
      this.way.normalize();
    }
  }

  // Reach in front before crossing the belt. Ask for a wrist and a
  // forward elbow, leaving the hand free to roll onto the grip. A hard
  // world-space wrist turn made the solver flip the elbow through the ribs.
  reach(fingers: Hand, radius: number, body: BodyShape) {
    const { j, approach, contact, pole, wrist, palm } = this;
    const across = ease(approach, 0.3, 1);
    const lift = ease(this.slide, 0.135, 1.09);
    palm.set(-1 + 1.25 * lift, 0.16 + path.roll * lift, 0.22 - 1.22 * lift).transformDirection(j.hips.matrixWorld);
    if (contact < 1) palm.lerp(this.normal.set(0, 1, 0).transformDirection(j.handR.matrixWorld), 1 - contact);
    fistReach(fingers, this.way, palm, radius, wrist).negate().add(this.point);
    const hand = j.handR.getWorldPosition(this.along);
    if (approach < 1) {
      const front = j.hips.localToWorld(this.normal.set(-0.22, path.lift, path.forward));
      front.lerp(wrist, across);
      front.addScaledVector(this.across.set(0, 0, 1).transformDirection(j.hips.matrixWorld), path.arc * Math.sin(across * Math.PI));
      wrist.copy(hand).lerp(front, ease(approach, 0, 0.55));
    } else wrist.lerp(hand, 1 - contact);
    pole.set(-0.7, -0.68, path.pole - 1.2 * lift).transformDirection(j.hips.matrixWorld);
    solveArm(j, false, { wrist, pole, keep: 58, body });
  }

  seat() {
    if (!this.follow) return;
    const hand = this.j.handR, grip = this.grip;
    this.pinned = true;
    this.from.copy(grip.position);
    this.turn.copy(grip.quaternion);
    const parent = hand.getWorldQuaternion(this.fit).invert();
    if (this.contact < 1) {
      this.along.set(0, 1, 0).applyQuaternion(this.turn);
      this.normal.copy(this.way).applyQuaternion(parent);
      this.turnWorld.setFromUnitVectors(this.along, this.normal);
      grip.quaternion.slerp(this.turnWorld.multiply(this.turn), this.follow);
    }
    if (this.contact) {
      this.tube.localToWorld(this.point.set(0, -this.slide, 0));
      grip.position.lerp(hand.worldToLocal(this.point), this.contact);
      const q = parent.multiply(this.tube.getWorldQuaternion(this.turnWorld)).multiply(mount);
      // A half turn about the axis seats the other flat.
      if (this.turnWorld.copy(q).multiply(flip).angleTo(grip.quaternion) < q.angleTo(grip.quaternion)) q.multiply(flip);
      grip.quaternion.slerp(q, this.contact);
    }
    grip.updateMatrixWorld(true);
  }
}
