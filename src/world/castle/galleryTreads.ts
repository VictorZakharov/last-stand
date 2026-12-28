// The landing between the two flights is level. Let the household walk
// and turn there normally, then pick up the leading boot again on the sweep.
import { STAIR, SWEEP, UPPER } from '../../data/castleKeep';
import { Quat, Vec3 } from '../../engine/api/index.ts';
import type { FootShape } from '../../entities/models/ik';
import { reachArm, type Joints } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import { FOOT, LANDING, LONG, RISE, TREAD, TURN } from './sweepLine';

const ease = (v: number) => smooth(clamp(v, 0, 1));
const up = new Vec3(0, 1, 0);
const pole = new Vec3(), at = new Vec3(), hip = new Vec3();
const hips = new Quat(), yaw = new Quat();
const legs = [0, 1];
const middle = 0.18 + 0.75 / 2;
const carpet = 0.007, pile = 0.012;
// The marble projects 30 mm past the nominal run, its runner 7 mm
// farther still. Centre the sole another 13 mm back to miss the stair rod.
const offset = 0.05;
const turnIn = SWEEP.r - 0.35;
const angle = Math.PI / 12;
const landingSlope = (STAIR.head - 0.45 - SWEEP.z + turnIn) / SWEEP.x;

function distance(x: number, z: number, sweep: boolean): number {
  if (!sweep) return FOOT - z;
  if (x > -SWEEP.x) return -x - SWEEP.x;
  if (z > SWEEP.z) return TURN + z - SWEEP.z;
  return SWEEP.r * Math.atan2(-x - SWEEP.x, SWEEP.z - z);
}

/** The points of stairWay(-1) are joined by chords. Its first point is
 * 350 mm inside the radius. Solve the radius at the planted foot's angle,
 * so rounding the next waypoint cannot slide a boot across the carpet. */
function radius(a: number): number {
  const k = Math.floor(a / angle);
  const before = k ? SWEEP.r : turnIn;
  const v = a - k * angle;
  return before * SWEEP.r * Math.sin(angle) / (before * Math.sin(v) + SWEEP.r * Math.sin(angle - v));
}

function footprint(out: Vec3, d: number, lateral: number, sweep: boolean): number {
  if (!sweep) {
    out.set(-lateral, 0, FOOT - d);
    return Math.PI;
  }
  if (d < 0) {
    out.set(-SWEEP.x - d, 0, SWEEP.z - turnIn - d * landingSlope + lateral);
    return -Math.PI / 2;
  }
  const a = Math.min(d, TURN) / SWEEP.r;
  const r = radius(a) - lateral;
  out.set(-SWEEP.x - r * Math.sin(a), 0, SWEEP.z - r * Math.cos(a) + Math.max(0, d - TURN));
  return a - Math.PI / 2;
}

function level(k: number, sweep: boolean): number {
  const n = sweep ? SWEEP.steps : STAIR.steps;
  // The great flight ends on the throne rug. The sweep begins just
  // beyond it and ends on the gallery runner.
  const rug = k > 0 && k <= n ? carpet : sweep && k === 0 ? 0 : pile;
  return (sweep ? LANDING : 0) + RISE * clamp(k, 0, n) + rug;
}

/** On the level approaches leave the gait's stride alone. Blend the
 * pile into its normal floor contact as the walker leaves the stair. */
function rugHeight(x: number, z: number, d: number, sweep: boolean): number {
  const landing = ease((1.71 - Math.abs(x)) / 0.24) * ease((STAIR.head + 0.15 - z) / 0.23);
  const approach = ease((FOOT + 1.4 - z) / 0.48);
  if (!sweep) return pile * Math.max(landing, approach * ease((0.1 - d) / 0.18));
  const gallery = ease((0.83 - Math.abs(x + 4.9)) / 0.18) * ease((d - LONG + 0.23) / 0.24);
  return pile * Math.max(landing, approach * gallery);
}

const foot = () => ({ pos: new Vec3(), facing: new Quat() });

export class GalleryTreads {
  /** The hem follows the tread blend. Match the ward's negative sign
   * uphill even when the sweep has brought the walker round to face south. */
  gather = 0;
  uphill = 0;
  private readonly feet = [foot(), foot()];
  private sweep = false;
  private sign = 0;
  private left = 0;
  private phase = 0;
  private settle = 0;
  private resting?: number;
  private together = false;
  private restarting = false;
  private hipY?: number;

  constructor(private readonly boots: FootShape[]) {}

  /** Face along the turn with the leading knee. The first short chord
   * leads away from the rail and points across the actual treads. */
  bearing(x: number, z: number, direction: number): number {
    if (x > -SWEEP.x + 0.6 || z > SWEEP.z) return direction;
    const d = distance(x, z, true);
    const angle = clamp(d / SWEEP.r, 0, Math.PI / 2) - Math.PI / 2;
    const sign = Math.cos(direction - angle) >= 0 ? 1 : -1;
    const target = angle + sign * 0.13 + (sign < 0 ? Math.PI : 0);
    const lead = ease((d + 0.6) / 0.6) * ease((TURN - d) / 0.58);
    return direction + lead * Math.atan2(Math.sin(target - direction), Math.cos(target - direction));
  }

  /** Continuous height for the pelvis, in the keep's frame. The two
   * projections agree across the level landing in front of the throne. */
  height(x: number, z: number): number {
    const sweep = x < -SWEEP.x / 2;
    const d = distance(x, z, sweep);
    const step = (d + offset) / (sweep ? TREAD : STAIR.run) + 0.5;
    return sweep ? clamp(LANDING + step * RISE, LANDING, UPPER.top) : clamp(step * RISE, 0, LANDING);
  }

  /** Keep the support foot stationary. Move the other one along its own
   * arc to the nearest tread, then lower it. On release lift it first and
   * pay back the distance over several steps, never in one frame. */
  private transfer(step: number, run: number, stopped: boolean, dt: number): number {
    if (stopped) {
      if (this.resting === undefined) {
        const start = Math.floor(this.phase - 0.5) + 0.5;
        const t = this.phase - start;
        this.together = t > 0.27 && t < 0.8;
        this.resting = start + (this.together ? middle : Math.round(t));
      }
      const bound = 0.76 * dt / run;
      this.phase += clamp(this.resting - this.phase, -bound, bound);
      if (this.together && Math.abs(this.resting - this.phase) < 1e-6) {
        this.settle = Math.min(1, this.settle + dt / 0.15);
      }
      this.restarting = true;
    } else if (this.restarting) {
      this.resting = undefined;
      if (this.settle) this.settle = Math.max(0, this.settle - dt / 0.126);
      else {
        const bound = 0.87 * dt / run;
        this.phase += clamp(step - this.phase, -bound, bound);
        this.restarting = Math.abs(step - this.phase) > 1e-6;
      }
    } else this.phase = step;
    return this.phase;
  }

  /** Override only the legs of the village walk. Each planted ankle has
   * a fixed world position and yaw until its partner takes the weight. */
  place(j: Joints, goal: { x: number; z: number } | null, dt: number): void {
    const { root } = j;
    const { x, z } = root.position;
    const sweep = x < -SWEEP.x / 2;
    const d = distance(x, z, sweep);
    const run = sweep ? TREAD : STAIR.run;
    const length = sweep ? LONG : STAIR.steps * STAIR.run;
    j.body.position.y += rugHeight(x, z, d, sweep) / root.scale.y;
    const weight = ease((d + 0.56) / 0.339) * ease((length + 0.38 - d) / 0.52);
    // The loose leading fold can reach the first riser while the ankle
    // is still on the hall runner. Gather it before the walk hands over.
    const apron = d >= 0 ? 0 : sweep ? 0.48 * ease((d + 0.93) / 0.42) : 0.43 * ease((d + 1.16) / 0.59);
    this.gather = apron;
    this.uphill = 0;
    if (!weight || this.sweep !== sweep) {
      this.sweep = sweep;
      this.sign = this.settle = 0;
      this.resting = undefined;
      this.restarting = false;
      this.hipY = undefined;
      if (!weight) return;
    }
    const a = clamp(d / SWEEP.r, 0, Math.PI / 2);
    const speed = !goal ? 0 : sweep ? -goal.x * Math.cos(a) + goal.z * Math.sin(a) : -goal.z;
    const stopped = Math.abs(speed) < 0.04;
    const scale = root.scale.y;
    const centre = (this.boots[0].toe - this.boots[0].heel) * scale / 2;
    if (!this.sign) {
      if (stopped) return;
      this.sign = Math.sign(speed);
      j.ankleL.getWorldPosition(at);
      j.ankleR.getWorldPosition(hip);
      const ahead = distance(at.x, at.z, sweep) > distance(hip.x, hip.z, sweep);
      const step = (d + offset + this.sign * centre) / run + 0.5;
      this.left = (Math.floor(step) + Number(ahead)) & 1;
    }
    const sign = this.sign;
    this.gather = weight + apron * (1 - weight);
    this.uphill = -sign * weight;
    const step = this.transfer((d + offset + sign * centre) / run + 0.5, run, stopped, dt);

    // Work out both reaches before lowering the body. A slower walker
    // may stand between two stones without stretching the downhill knee.
    const sway = 0.011 * Math.cos(2 * Math.PI * step);
    const stance = (sweep ? -0.15 : -0.13) + 0.019 * sign + sway;
    let change = (stance - j.body.position.y) * weight;
    const span = (j.P.thighL + j.P.shinL - 0.012) * scale;
    for (const i of legs) {
      const ankle = i ? j.ankleR : j.ankleL;
      const thigh = i ? j.thighR : j.thighL;
      const { pos, facing } = this.feet[i];
      ankle.getWorldPosition(pos);
      ankle.getWorldQuaternion(facing);
      const parity = i ? 1 - this.left : this.left;
      const from = parity + 2 * Math.floor((step - parity) / 2);
      const t = clamp(step - from - 0.5, 0, 1);
      const planted = t > 0 && t < 1 ? ease(this.settle) : 0;
      // Read bottom to top in either direction. Lift before the toe
      // reaches the riser. In reverse the heel clears it before dropping.
      const u = ease((t - 0.18) / 0.75);
      const low = level(from, sweep), mid = level(from + 1, sweep), high = level(from + 2, sweep);
      const h = low + (mid - low) * ease(t / 0.31) + (high - mid) * ease((t - 0.26) / 0.31);
      const arc = 0.055 * Math.sin(Math.PI * t) ** 2;
      const k = from + 2 * u;
      const along = (k - 0.5) * run - offset - sign * centre;
      const turn = footprint(at, along, (i ? -1 : 1) * sign * 0.103, sweep);
      at.y = (h + arc) * (1 - planted) + mid * planted + this.boots[i].sole * scale;
      pos.lerp(at, weight);
      facing.slerp(yaw.setFromAxisAngle(up, turn + (sign < 0 ? Math.PI : 0)), weight);
      thigh.getWorldPosition(hip);
      const across = (hip.x - pos.x) ** 2 + (hip.z - pos.z) ** 2;
      change = Math.min(change, (pos.y + Math.sqrt(Math.max(0, span * span - across)) - hip.y) / scale);
    }
    // As the downhill boot leaves the floor, its reach ceases to limit the
    // stance. Rise under control instead of springing to full extension.
    const before = j.hips.getWorldPosition(hip).y;
    if (this.hipY !== undefined && dt > 0) {
      change -= weight * Math.max(0, before + change * scale - this.hipY - 1.1 * dt) / scale;
    }
    this.hipY = before + change * scale;
    j.body.position.y += change;
    j.hips.getWorldQuaternion(hips).invert();
    for (const i of legs) {
      const thigh = i ? j.thighR : j.thighL;
      const knee = i ? j.kneeR : j.kneeL;
      const ankle = i ? j.ankleR : j.ankleL;
      const { pos, facing } = this.feet[i];
      pole.set(0, 0, 1).applyQuaternion(facing).applyQuaternion(hips);
      j.hips.worldToLocal(pos);
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, pos, pole, -1, 0.009);
      ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(hips).multiply(facing);
    }
    // At either end of the sweep the village stride can be half a phase
    // out with the stair stride. Follow the lower sole over the level rug.
    const atFoot = sweep && d < -0.2 && d > -0.56;
    if (atFoot || d > length - 0.14) {
      let low = Infinity;
      for (const i of legs) {
        const ankle = i ? j.ankleR : j.ankleL;
        const { heel, sole, toe } = this.boots[i];
        ankle.updateWorldMatrix(true, false);
        low = Math.min(low, at.set(0, -sole, -heel).applyMatrix4(ankle.matrixWorld).y,
          at.set(0, -sole, toe).applyMatrix4(ankle.matrixWorld).y);
      }
      const gap = low - (sweep && !atFoot ? UPPER.top : LANDING) - pile;
      const overlap = atFoot ? ease((d + 0.56) / 0.17) * ease((-0.2 - d) / 0.11)
        : ease((d - length + 0.14) / 0.18) * ease((length + 0.38 - d) / 0.18);
      j.body.position.y -= clamp(gap - 0.003, 0, 0.033) * overlap / scale;
    }
  }
}
