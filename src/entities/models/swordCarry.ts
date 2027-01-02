// A lone Sword rides on the left hip. The belt swivel brings the mouth
// round to the free hand. The same slide runs backwards on a quick redraw.
import { Mat4, Node, Quat, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { clamp, smooth } from '../../util';
import { type ArmMemory, fitArm, recall, remembered, solveArm } from './armIK';
import { elevationLimit, rotationRange, shoulderAngles, wristAngles, wristTurn, type BodyShape } from './anatomy';
import { fistReach, fistTurn, gripTurn, SLANT, type Hand } from './hands';
import type { Joints } from './rig';
import { lathe, Sculpt } from './shapes';
import type { WeaponMaterials } from './weapons';
import { tunable } from '../../core/tuning';
import { SWORD_CARRY } from '../../data/sword';

const path = tunable('swordCarry', { forward: 0.335, lift: 0.115, arc: 0.07, offer: 0.106, pole: 1.32,
  swivel: -0.1, pull: -0.235, roll: 0.64, out: 0.21, drop: 0.19 });
/** how fast the elbow of the hand on the case goes round at most (m/s), and how quickly that hand turns about the case
 *  (1/s). (Two places for that elbow are as good at some turns of his hips under his chest, one behind him and one out at
 *  his side, and it went from one to the other in a frame as he turned back from a run: 32 cm, his hand 16.) */
const caseArm = tunable('swordCaseArm', { elbow: 4, turns: 20 });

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
  private open = 0;
  private readonly rest = new Vec3();
  private readonly upper = new Quat();
  private readonly lower = new Quat();
  private readonly low = new Quat();
  private readonly walking = { at: new Vec3(), upper: new Quat(), lower: new Quat(), hand: new Quat(), slant: 0 };
  private fromWalk = false;
  private readonly basis = new Mat4();
  private pinned = false;
  private slide = 0;
  private readonly along = new Vec3();
  private readonly across = new Vec3();
  private readonly normal = new Vec3();
  private readonly wrist = new Vec3();
  private readonly pole = new Vec3();
  private readonly palm = new Vec3();
  private readonly target = new Quat();
  private readonly view = new Quat();
  readonly caseBody = { a: new Vec3(), b: new Vec3(0, 0.94, 0), ra: 0.045, rb: 0.025 };
  private approach = 0;
  get reaching() { return this.tube.visible && this.open < 1; }
  private readonly point = new Vec3();
  private readonly way = new Vec3();
  private readonly brace = new Vec3();
  /** what the left arm's two solves each remember as his hand comes onto the case and leaves it, both made each frame:
   *  each begun from the other's elbow, his own went 14 cm in the frame he began to let go */
  private hanging?: ArmMemory;
  private bracing?: ArmMemory;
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

  /** The case and the sword in it `draw` of the way out; `clasped`: how far his left hand has the case as he runs. */
  pose(draw: number | undefined, clasped = 0) {
    this.tube.visible = draw !== undefined;
    if (!this.steady) this.hanging = this.bracing = undefined;
    this.steady = this.free = this.approach = 0;
    if (draw === undefined || draw <= SWORD_CARRY.clear) this.fromWalk = false;
    if (draw === undefined) return;
    this.approach = clamp(draw / 0.28, 0, 1);
    this.open = ease(draw, SWORD_CARRY.clear, 1);
    this.free = 1 - ease(draw, 0.22, 0.3);
    this.steady = Math.max(clasped, ease(draw, 0.03, 0.28) * (1 - ease(draw, 0.72, 0.98)));
    this.slide = 0.135 + 0.955 * ease(draw, 0.3, SWORD_CARRY.clear);
    const offer = ease(draw, 0, 0.25) * (1 - ease(draw, 0.34, SWORD_CARRY.clear));
    const swivel = ease(draw, 0.18, SWORD_CARRY.clear);
    const lift = ease(draw, 0.3, SWORD_CARRY.clear);
    const hip = this.j.hips;
    // The hanging case sits outside the moving thigh. Its lip comes
    // in as the left arm takes the weight.
    const place = (k: number) => {
      this.tube.position.set(0.239 + 0.025 * (1 - this.steady) + path.out * lift * k, 0.06 - path.drop * lift * k, 0.068 + path.offer * offer + path.pull * lift * k);
      const t = swivel * k;
      const y = this.along.set(0.23 + 0.27 * t, -0.64 + 0.12 * t, -0.76 + path.swivel * t).normalize();
      const z = this.normal.set(1, 0, 0).addScaledVector(y, -y.x).normalize();
      this.tube.quaternion.setFromRotationMatrix(this.basis.makeBasis(this.across.crossVectors(y, z), y, z));
    };
    // Hold the last reachable pose as the start of the free arc.
    // During that arc the case alone settles back on the belt.
    place(1);
    hip.localToWorld(this.point.copy(this.tube.position).addScaledVector(this.along, -this.slide));
    this.way.copy(this.along).transformDirection(hip.matrixWorld);
    if (this.open) place(1 - this.open);
  }

  // The run resumes as the return starts. Keep the last low pose
  // relative to the chest, so the running pump cannot re-pose the
  // endpoint of the arc each frame. A new draw can reverse that arc.
  rememberLow(fingers: Hand, slant: number) {
    if (!this.tube.visible || this.open !== 1) return;
    const { j, walking } = this;
    walking.at.copy(j.shoulderR.position);
    walking.upper.copy(j.shoulderR.quaternion);
    walking.lower.copy(j.elbowR.quaternion);
    walking.hand.copy(j.handR.quaternion).multiply(gripTurn(fingers, this.grip, this.view, slant));
    walking.slant = slant;
    this.fromWalk = true;
  }

  // Reach across in front of the tunic. Once the fingers take the
  // handle the solver can roll the palm and slant it on the grip.
  reach(fingers: Hand, radius: number, body: BodyShape, move: number, dt: number) {
    const { j, approach, pole, wrist, palm } = this;
    if (!approach) {
      fitArm(j, false, undefined, body, undefined, undefined, 16);
      wristTurn(4, 0, -16 * Math.min(1, move * 2), false, j.handR.quaternion);
      return 0;
    }
    let slant = 0;
    if (this.fromWalk) {
      const saved = this.walking;
      this.rest.copy(saved.at);
      this.upper.copy(saved.upper);
      this.lower.copy(saved.lower);
      this.low.copy(saved.hand);
      slant = saved.slant;
    } else if (this.open) {
      slant = fitArm(j, false, gripTurn(fingers, this.grip, this.view), body, SLANT).slant;
      this.rest.copy(j.shoulderR.position);
      this.upper.copy(j.shoulderR.quaternion);
      this.lower.copy(j.elbowR.quaternion);
      this.low.copy(j.handR.quaternion).multiply(gripTurn(fingers, this.grip, this.view, slant));
    }
    const across = ease(approach, 0.3, 1);
    const lift = ease(this.slide, 0.135, 1.09);
    palm.set(-1 + 1.25 * lift, 0.16 + path.roll * lift, 0.22 - 1.22 * lift).transformDirection(j.hips.matrixWorld);
    // Pull clear before rolling the forearm. The extra space is
    // taken up again as the arm descends into the low pose.
    this.point.addScaledVector(this.way, -0.085 * ease(this.open, 0, 0.05));
    fistReach(fingers, this.way, palm, radius, wrist).negate().add(this.point);
    const hand = j.handR.getWorldPosition(this.along);
    pole.set(-0.7, -0.68, path.pole - 1.2 * lift).transformDirection(j.hips.matrixWorld);
    if (approach < 1) {
      const front = j.hips.localToWorld(this.normal.set(-0.22, path.lift, path.forward));
      front.lerp(wrist, across);
      front.addScaledVector(this.across.set(0, 0, 1).transformDirection(j.hips.matrixWorld), path.arc * Math.sin(across * Math.PI));
      wrist.copy(hand).lerp(front, ease(approach, 0, 0.55));
      // On the first and last walking frames the swing may still
      // be behind the hip. Let the elbow return with that stride.
      const near = ease(approach, 0, 0.4);
      pole.lerp(j.elbowR.getWorldPosition(this.point).sub(j.shoulderR.getWorldPosition(this.normal)).normalize(), 1 - near);
      solveArm(j, false, { wrist, pole, keep: 10 + 35 * near, shoulderW: 16, girdle: false, body });
      // Roll toward the grip throughout the reach, not on the last
      // frame before contact. This already includes the idle palm turn.
      const take = ease(approach, 0.12, 1);
      wristTurn(4 + 78 * take, 19 * take, -16 * Math.min(1, move * 2) * (1 - take) - 12 * take, false, j.handR.quaternion);
      return 0;
    }
    const fit = solveArm(j, false, { wrist, pole, body,
      hand: fistTurn(fingers, this.way, palm, this.target),
      vis: gripTurn(fingers, this.grip, this.view),
      roll: { axis: this.way, at: this.point, range: 2.85 },
      // The hilt stays on its line while the elbow comes round the rib cage.
      maxMove: 5 * dt / j.root.scale.x, maxJerk: 150 * dt * dt,
      slant: SLANT, slantOnHandle: true, glide: 1, flexion: [-36, 28], inside: 5, wristW: 0.7,
    });
    if (!this.open) return fit.slant;
    // The elbow stays a hinge. Blend the visible wrist in its own
    // coordinates so it never takes the long way round on release.
    const k = this.open;
    j.shoulderR.position.lerp(this.rest, k);
    j.shoulderR.quaternion.slerp(this.upper, k);
    j.elbowR.quaternion.slerp(this.lower, k);
    const a = wristAngles(j.handR.quaternion.multiply(gripTurn(fingers, this.grip, this.view, fit.slant)), false);
    const b = wristAngles(this.low, false);
    const mix = (x: number, y: number) => x + k * (y - x);
    slant = mix(fit.slant, slant);
    wristTurn(mix(a.pronation, b.pronation), mix(a.flexion, b.flexion), mix(a.radial, b.radial), false, j.handR.quaternion);
    j.handR.quaternion.multiply(gripTurn(fingers, this.grip, this.view, slant).invert());
    return slant;
  }

  braceCase(fingers: Hand, body: BodyShape, dt: number) {
    const { j, wrist, pole, palm, steady } = this;
    const rest = steady < 1;
    if (!rest && this.bracing) recall(j.shoulderL, this.bracing);
    if (rest) {
      this.bracing ??= remembered(j.shoulderL);
      if (this.hanging) recall(j.shoulderL, this.hanging);
      fitArm(j, true, undefined, body);
      this.hanging = remembered(j.shoulderL);
      recall(j.shoulderL, this.bracing);
      this.rest.copy(j.shoulderL.position);
      this.upper.copy(j.shoulderL.quaternion);
      this.lower.copy(j.elbowL.quaternion);
      this.low.copy(j.handL.quaternion);
    }
    this.tube.localToWorld(this.brace.set(0, 0.078 + 0.038 * ease(this.slide, 0.5, 1.09), 0));
    const axis = this.along.set(0, -1, 0).transformDirection(this.tube.matrixWorld);
    palm.set(0.26, 0.95, -0.23).transformDirection(j.hips.matrixWorld);
    fistReach(fingers, axis, palm, 0.038, wrist).negate().add(this.brace);
    pole.set(0.85, -1, -0.35).transformDirection(j.chest.matrixWorld);
    const fit = solveArm(j, true, { wrist, pole, body, keep: 14,
      hand: fistTurn(fingers, axis, palm, this.target), roll: { axis, at: this.brace, range: 1.8 },
      slant: SLANT, slantOnHandle: true, flexion: [-36, 28], inside: 5, wristW: 0.7,
      glide: 1 - Math.exp(-caseArm.turns * dt), maxMove: caseArm.elbow * dt / j.root.scale.x });
    // This hand has no carried node. Its visible turn includes the
    // slant that would otherwise be applied by hold() on a handle.
    j.handL.quaternion.multiply(this.fit.setFromAxisAngle(this.normal.set(0, 0, 1), fit.slant));
    if (rest) {
      this.bracing = remembered(j.shoulderL);
      if (this.hanging) recall(j.shoulderL, this.hanging);
      j.shoulderL.position.lerp(this.rest, 1 - steady);
      j.shoulderL.quaternion.slerp(this.upper, 1 - steady);
      j.elbowL.quaternion.slerp(this.lower, 1 - steady);
      j.handL.quaternion.slerp(this.low, 1 - steady);
    } else this.hanging = this.bracing = undefined;
  }

  // The skirt makes room for the swinging hand after the IK fit.
  // Preserve that lateral clearance while limiting the backswing
  // and the upper arm's rotation as the empty hand leaves the belt.
  finishSwing() {
    const shoulder = this.j.shoulderR, q = shoulder.quaternion;
    const a = shoulderAngles(q, false);
    const limit = elevationLimit(a.plane);
    const [low, high] = rotationRange(Math.min(a.elevation, limit));
    const twist = a.rotation - clamp(a.rotation, low, high);
    if (!twist && a.elevation <= limit) return;
    if (a.elevation > limit) {
      const d = this.normal.set(0, -1, 0).applyQuaternion(q);
      const axis = this.along.set(d.z, 0, -d.x).normalize();
      q.premultiply(this.fit.setFromAxisAngle(axis, (a.elevation - limit) * Math.PI / 180));
    }
    if (twist) q.multiply(this.fit.setFromAxisAngle(up, twist * Math.PI / 180));
    shoulder.updateMatrixWorld(true);
  }

  // Once gripped, only the fitted arm carries the prop. Bring the
  // case into line before the left hand reaches its actual lip.
  alignCase() {
    if (this.approach < 1 || this.open) return;
    const { grip, tube } = this, hip = this.j.hips;
    grip.getWorldPosition(this.point);
    this.normal.set(0, 1, 0).transformDirection(grip.matrixWorld).applyQuaternion(hip.getWorldQuaternion(this.fit).invert());
    this.along.set(0, 1, 0).applyQuaternion(tube.quaternion);
    tube.quaternion.premultiply(this.turnWorld.setFromUnitVectors(this.along, this.normal));
    tube.position.copy(hip.worldToLocal(this.point)).addScaledVector(this.normal, this.slide);
  }

  // With the hand open the belt owns the entire prop. The grip is a
  // child of the wrist, so seat it after the skirt and shoulder pass.
  seat() {
    if (!this.tube.visible || this.approach === 1) return;
    const { grip, j, tube } = this;
    this.pinned = true;
    this.from.copy(grip.position);
    this.turn.copy(grip.quaternion);
    tube.localToWorld(this.point.set(0, -this.slide, 0));
    grip.position.copy(j.handR.worldToLocal(this.point));
    const q = j.handR.getWorldQuaternion(this.fit).invert().multiply(tube.getWorldQuaternion(this.turnWorld)).multiply(mount);
    if (this.turnWorld.copy(q).multiply(flip).angleTo(grip.quaternion) < q.angleTo(grip.quaternion)) q.multiply(flip);
    grip.quaternion.copy(q);
    grip.updateMatrixWorld(true);
  }
}
