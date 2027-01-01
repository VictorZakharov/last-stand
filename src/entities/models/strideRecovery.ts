// A press can undo the stop before either boot has settled. Keep the supporting sole in world
// space and retarget the lifted one from its last visible position. The gait keeps running below
// this correction and takes each leg back in its own swing.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { clamp, lerp, smooth } from '../../util';
import { clampAnkle, shoulderExcess } from './anatomy';
import type { FootShape, LegIK } from './ik';
import { reachArm, rollOntoToe, type Joints } from './rig';

const up = new Vec3(0, 1, 0);
const right = new Vec3(1, 0, 0);
const sides = ['L', 'R'] as const;
type Side = typeof sides[number];
const ease = (x: number, a: number, b: number) => smooth(clamp((x - a) / (b - a), 0, 1));
const turn = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Let the heel rise about the planted toe if the supporting leg would
 * otherwise straighten too fast, including the last frame of a corner. */
function finishPush(j: Joints, side: Side, shape: FootShape, least: number, rotation: Quat, front: Vec3) {
  const knee = j[`knee${side}`], ankle = j[`ankle${side}`];
  const a = j.P.thighL, b = j.P.shinL;
  const length = (bend: number) => Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(bend));
  const rise = length(knee.rotation.x) - length(least);
  front.set(0, 0, 1).applyQuaternion(ankle.getWorldQuaternion(rotation));
  const pitch = Math.asin(clamp(-front.y, -1, 1));
  rollOntoToe(j, side, pitch + Math.min(0.18, rise / shape.toe), shape);
  clampAnkle(ankle.quaternion, side === 'L', true);
}

/** Remember angular velocity even across a held weapon switching from carry to idle.
 * Approach a big correction at a rate that leaves time to brake before reaching it. */
export class CarryThrough {
  private readonly chain;
  private readonly ankles;
  private readonly step = new Quat();
  private readonly wish = new Quat();
  private readonly incoming = new Quat();
  private readonly still = new Quat();
  private readonly toe = new Vec3();
  private readonly scale: number;
  constructor(private readonly j: Joints, private readonly legs: LegIK,
    private readonly ground: (x: number, z: number) => number) {
    this.scale = j.root.getWorldScale(new Vec3()).y;
    this.ankles = sides.map(side => {
      const node = j[`ankle${side}`], knee = j[`knee${side}`];
      return { node, knee, bend: knee.rotation.x, previous: node.quaternion.clone() };
    });
    this.chain = [j.shoulderL, j.elbowL, j.shoulderR, j.elbowR, j.neck, j.head, j.chest, j.spine]
      .map(node => ({ node, previous: node.quaternion.clone(), velocity: new Quat() }));
  }
  follow(dt: number, moving: boolean) {
    this.followUpper(dt, moving);
    this.followFeet(dt, moving);
  }

  followUpper(dt: number, moving: boolean) {
    if (dt <= 0) return;
    if (!moving) {
      for (const { node, previous, velocity } of this.chain) {
        this.step.copy(previous).invert().multiply(node.quaternion);
        velocity.identity().rotateTowards(this.step, 7.5 * dt);
        previous.copy(node.quaternion);
      }
      return;
    }
    const limit = 185 * dt * dt;
    for (const { node, previous, velocity } of this.chain) {
      const q = node.quaternion;
      this.incoming.copy(velocity);
      this.step.copy(previous).invert().multiply(q);
      if (velocity.angleTo(this.step) > limit) {
        const left = this.still.angleTo(this.step);
        const speed = Math.min(7.5 * dt, Math.sqrt(limit * left));
        this.wish.copy(this.still).rotateTowards(this.step, speed);
        velocity.rotateTowards(this.wish, limit);
        q.copy(previous).multiply(velocity).normalize();
      } else velocity.copy(this.step);
      // Brake the free arm before its momentum can carry it past the
      // shoulder's range. Clipping it at the limit stopped it in one frame.
      if (this.legs.forwardBalance && node === this.j.shoulderL) {
        const speed = velocity.angleTo(this.still);
        const braking = speed / (2 * limit);
        const stop = this.wish.copy(this.still).slerp(velocity, braking).premultiply(q);
        if (shoulderExcess(stop, true) > 0.01 && shoulderExcess(stop, true) > shoulderExcess(previous, true)) {
          velocity.copy(this.incoming).rotateTowards(this.still, limit);
          q.copy(previous).multiply(velocity).normalize();
        }
      }
      previous.copy(q);
    }
  }

  followFeet(dt: number, moving: boolean) {
    if (dt <= 0) return;
    if (!moving) {
      for (const foot of this.ankles) {
        foot.previous.copy(foot.node.quaternion);
        foot.bend = foot.knee.rotation.x;
      }
      return;
    }
    for (const [i, leg] of this.ankles.entries()) {
      const { node, knee, previous } = leg;
      const foot = this.legs.contacts[i];
      const least = leg.bend - 16 * dt;
      if (foot.state === 'plant' && knee.rotation.x < least && (this.legs.forwardBalance || Math.abs(this.legs.leansAside) > 0.04)) {
        const thigh = i ? this.j.thighR : this.j.thighL;
        if (this.j.hips.worldToLocal(node.getWorldPosition(this.toe)).z < thigh.position.z) {
          finishPush(this.j, sides[i], this.legs.measureFeet()[i], least, this.step, this.toe);
        }
      }
      if (foot.state === 'swing' && foot.t < 0.2) {
        // Carry the knee's bend into the gait's first airborne frames too.
        if (knee.rotation.x > leg.bend + 16 * dt) knee.rotation.x = leg.bend + 16 * dt;
        // On the first fast stride the heel can rise slower than the shin pitches.
        // Unroll the toes as the leg leaves its support, before limiting ankle speed.
        const { sole, toe } = this.legs.measureFeet()[i];
        const tip = node.localToWorld(this.toe.set(0, -sole, toe));
        const floor = this.ground(tip.x, tip.z);
        const clear = floor + 0.012 * this.scale * (1 - ease(foot.t, 0, 0.2));
        const lift = (clear - tip.y) / this.scale;
        if (lift > 0) {
          node.quaternion.multiply(this.step.setFromAxisAngle(right, -Math.min(0.15, lift / toe)));
          if (clampAnkle(node.quaternion, i === 0, tip.y <= floor)) {
            // A boot at the ankle limit has to follow the thigh off the ground.
            node.localToWorld(tip.set(0, -sole, toe));
            const rise = (clear - tip.y) / this.scale;
            const thigh = i ? this.j.thighR : this.j.thighL;
            const behind = thigh.position.z - this.j.hips.worldToLocal(tip).z;
            if (rise > 0 && behind > 0.12) {
              thigh.quaternion.premultiply(this.step.setFromAxisAngle(right, Math.min(0.06, rise / behind)));
            }
          }
        }
      }
      if (foot.state !== 'plant') node.quaternion.copy(previous.rotateTowards(node.quaternion, 17 * dt));
      // Check both corners after limiting ankle speed. The edge can still
      // scuff the ground on the first toe-off after several short presses,
      // even going straight.
      if (foot.state === 'swing' && foot.t < 0.25) {
        this.legs.clearSole(i, 0.016 * this.scale * (1 - ease(foot.t, 0.12, 0.25)), leg.bend + 16 * dt);
      }
      leg.bend = knee.rotation.x;
      previous.copy(node.quaternion);
    }
  }
}

class Boot {
  readonly at = new Vec3();
  readonly rotation = new Quat();
  readonly from = new Vec3();
  readonly lifted = new Quat();
  readonly target = new Vec3();
  readonly aim = new Quat();
  readonly knee = new Vec3();
  readonly native = new Vec3();
  readonly nativeTurn = new Quat();
  readonly shown = new Vec3();
  readonly shownTurn = new Quat();
  readonly sign: number;
  time = 0;
  handoff = 0;
  bend = 0;
  duration = 0;
  planted = 0;
  idle = false;
  yaw = 0;
  constructor(readonly side: Side, readonly shape: FootShape) { this.sign = side === 'L' ? 1 : -1; }
  lift(duration: number, idle = false) {
    this.idle = idle;
    this.from.copy(this.shown);
    this.lifted.copy(this.shownTurn);
    this.duration = duration;
    this.time = 0;
    this.planted = 0;
  }
}

/** Smooth the high frequency changes of intent without delaying movement, facing or attacks. */
export class StrideRecovery {
  private readonly boots: Boot[];
  private readonly turns: { bone: Node; a: Quat; b: Quat }[];
  private readonly position = new Vec3();
  private readonly filtered = new Vec3();
  private readonly scale: number;
  private readonly velocity = new Vec3();
  private readonly way = new Vec3();
  private readonly across = new Vec3();
  private age = 0;
  private quiet = 0;
  private yaw: number;
  private still = 0;
  private compression = 0;

  constructor(private readonly j: Joints, private readonly legs: LegIK, private readonly ground: (x: number, z: number) => number,
    last: Vec3, here: Vec3, facing: number, previous: number) {
    this.scale = j.root.getWorldScale(new Vec3()).y;
    this.yaw = previous;
    const reverse = new Quat().setFromAxisAngle(up, previous - facing);
    const shapes = legs.measureFeet();
    this.boots = sides.map((side, index) => {
      const boot = new Boot(side, shapes[index]);
      const ankle = j[`ankle${side}`];
      ankle.getWorldPosition(boot.at).sub(here).applyQuaternion(reverse).add(last);
      ankle.getWorldQuaternion(boot.rotation).premultiply(reverse);
      boot.shown.copy(boot.at);
      boot.shownTurn.copy(boot.rotation);
      boot.bend = j[`knee${side}`].rotation.x;
      const front = new Vec3(0, 0, 1).applyQuaternion(boot.rotation);
      boot.yaw = Math.atan2(front.x, front.z);
      const hip = j[`thigh${side}`].getWorldPosition(new Vec3());
      j[`knee${side}`].getWorldPosition(boot.knee).sub(hip).normalize().applyQuaternion(reverse);
      const way = new Vec3(Math.sin(previous), 0, Math.cos(previous));
      const ahead = boot.at.clone().sub(last).dot(way);
      // When gathering a quick runner's last stride, the trailing toe
      // can already be at full reach. Counting it as a new plant forces
      // the pelvis down another 5 cm before the front foot can take over.
      const leaving = legs.forwardBalance && ahead < -0.34 * this.scale
        && here.clone().sub(last).dot(way) > 0 && boot.bend < 0.8;
      if (leaving || boot.at.y > this.floor(boot) + 0.012) {
        boot.lift(ahead > 0 ? 0.083 : 0.19);
      }
      return boot;
    });
    this.turns = [j.body, j.hips, j.spine, j.chest, j.neck, j.head, j.shoulderL, j.elbowL, j.handL,
      j.shoulderR, j.elbowR, j.handR].map(bone => ({ bone, a: bone.quaternion.clone(), b: bone.quaternion.clone() }));
    this.position.copy(j.body.position);
    this.filtered.copy(this.position);
  }

  private floor(boot: Boot) {
    const { at, shape, rotation } = boot;
    const local = up.clone().applyQuaternion(rotation.clone().invert());
    return this.ground(at.x, at.z) + this.scale * (shape.sole * local.y + Math.max(shape.heel * local.z, -shape.toe * local.z));
  }

  advance(dt: number, velocity: Vec3, changed: boolean, pressed: boolean) {
    if (changed) for (const boot of this.boots) {
      if (!boot.handoff) continue;
      boot.handoff = boot.duration = 0;
      boot.at.copy(boot.shown);
      boot.rotation.copy(boot.shownTurn);
      if (boot.at.y > this.floor(boot) + 0.012) boot.lift(0.15);
    }
    this.age += dt;
    this.quiet = changed ? 0 : this.quiet + dt;
    this.still = !pressed && velocity.lengthSq() < 0.15 ** 2 ? this.still + dt : 0;
    this.velocity.copy(velocity);
    this.velocity.y = 0;
    return this.still < 0.64 && (!pressed || this.quiet < 0.62);
  }

  apply(here: Vec3, facing: number, dt: number, pressed: boolean) {
    if (!dt) return;
    const { j, velocity } = this;
    for (const boot of this.boots) {
      const ankle = j[`ankle${boot.side}`];
      ankle.getWorldPosition(boot.native);
      ankle.getWorldQuaternion(boot.nativeTurn);
    }
    const speed = velocity.length();
    const out = pressed ? ease(this.quiet, 0.28, 0.54) : ease(this.still, 0, 0.6);
    const follow = 1 - Math.exp(-dt * 14);
    const load = ease(this.age, 0, 0.16) * (1 - out);
    const raw = j.body.position.clone();
    // Short repeated steps pass over a nearly straight support leg. Let the
    // leg reach below set the low point, reserving compression for fast braking.
    const run = ease(speed, 1.4, 5.5);
    const sink = 0.004 + run * (0.035 + 0.055 * (1 - ease(this.age, 0.12, 0.38)));
    const wanted = new Vec3(raw.x * 0.28, -sink, 0.005);
    this.position.lerp(raw.clone().lerp(wanted, load), follow);
    this.filtered.lerp(this.position, follow);
    j.body.position.copy(this.filtered).lerp(raw, out);
    for (const { bone, a, b } of this.turns) {
      a.slerp(bone.quaternion, follow);
      b.slerp(a, follow);
      bone.quaternion.slerp(b, 1 - out);
    }
    // The gait tilts the whole body about the feet under braking. Unwind
    // that tilt here, before planting the boots and balancing the spine.
    if (j.body.rotation.x < 0) j.body.rotation.x *= 1 - load;
    this.yaw += turn(facing - this.yaw) * (1 - Math.exp(-dt * 13));
    const yaw = facing + turn(this.yaw - facing) * (1 - out);
    j.body.quaternion.premultiply(new Quat().setFromAxisAngle(up, yaw - facing));
    this.way.set(Math.sin(yaw), 0, Math.cos(yaw));
    this.across.set(this.way.z, 0, -this.way.x);
    const hip = j.hips.getWorldPosition(new Vec3());
    const trunk = j.neck.getWorldPosition(new Vec3()).sub(hip);
    const lean = (6 + Math.min(8, speed * 1.6)) * Math.PI / 180;
    const pitch = (lean - Math.atan2(trunk.dot(this.way), trunk.y)) * load;
    j.spine.rotation.x += pitch * 0.76;
    j.chest.rotation.x += pitch * 0.5;
    j.neck.rotation.x -= pitch * 0.77;
    j.head.rotation.x -= pitch * 0.2;
    this.step(here, yaw, dt, speed);
    this.solve(dt, out, pressed);
  }

  private step(here: Vec3, yaw: number, dt: number, speed: number) {
    const { boots, scale, velocity } = this;
    const running = ease(speed, 1.6, 5.5);
    const duration = lerp(0.205, 0.173, running);
    let next: Boot | undefined, need = 0;
    for (const boot of boots) {
      const { sign, shape, target } = boot;
      const remaining = boot.duration ? boot.duration - boot.time : duration;
      target.copy(here).addScaledVector(this.across, sign * lerp(0.124, 0.162, running) * scale);
      target.addScaledVector(velocity, Math.min(0.24, remaining + 0.043));
      target.y = this.ground(target.x, target.z) + shape.sole * scale;
      boot.aim.setFromAxisAngle(up, yaw + sign * 0.11);
      if (this.still && (!boot.duration || boot.idle)) {
        target.copy(boot.native);
        boot.aim.copy(boot.nativeTurn);
      }
      if (boot.duration) continue;
      boot.planted += dt;
      const limit = this.still ? 0.018 : 0.23;
      const desire = Math.max(target.distanceTo(boot.at) - limit, (Math.abs(turn(yaw - boot.yaw)) - 0.46) * 0.4);
      if (desire > need) { need = desire; next = boot; }
    }
    const swing = boots.find(boot => boot.duration);
    if (next) {
      // On a pivot the loaded shin can run out of room before the other boot
      // lands. Let it push off a few frames early instead of locking the knee.
      const stretched = !this.still && next.planted > 0.05 && next.bend < 0.63
        && next.shown.clone().sub(here).dot(velocity) < -0.12;
      const lead = stretched ? 0.094 : 0.038 + 0.048 * running;
      if (!swing || swing.duration - swing.time <= lead) next.lift(duration, this.still > 0);
    }
    for (const boot of boots) {
      if (!boot.duration) continue;
      boot.time += dt;
      if (boot.duration - boot.time < dt * 0.5) boot.time = boot.duration;
      const t = boot.time / boot.duration;
      const k = smooth(t);
      boot.at.copy(boot.from).lerp(boot.target, k);
      boot.rotation.copy(boot.lifted).slerp(boot.aim, k);
      const high = Math.min(0.067 + 0.058 * running, 0.042 + boot.from.distanceTo(boot.target) * 0.24);
      boot.at.y = Math.max(boot.at.y, this.floor(boot)) + high * Math.sin(Math.PI * t) ** 1.45 * ease(boot.duration, 0.05, 0.15);
      if (t === 1) {
        boot.duration = 0;
        boot.yaw = yaw + boot.sign * 0.11;
      }
    }
  }

  private solve(dt: number, out: number, pressed: boolean) {
    const { j, legs, scale, boots } = this;
    const reach = (j.P.thighL + j.P.shinL) * scale * lerp(0.985, 1, out);
    const contacts = legs.poseFeet();
    let drop = 0;
    for (const boot of boots) {
      if (boot.handoff > 0) continue;
      // Start accepting weight before the heel meets the ground. Project
      // the hip to touchdown, since the landing target leads the moving body.
      const left = boot.duration ? boot.duration - boot.time : 0;
      if (left >= 0.085) continue;
      const d = j[`thigh${boot.side}`].getWorldPosition(new Vec3()).sub(boot.duration ? boot.target : boot.at);
      d.addScaledVector(this.velocity, left);
      const high = Math.sqrt(Math.max(0, reach * reach - d.x * d.x - d.z * d.z));
      drop = Math.max(drop, (d.y - high) / scale * (1 - ease(left, 0, 0.085)));
    }
    // The pelvis rises over the next boot, not in a single frame when
    // the old support leaves the ground.
    this.compression = Math.max(drop, this.compression - dt * 0.46);
    j.body.position.y -= lerp(this.compression, drop, out);
    const inverse = j.hips.getWorldQuaternion(new Quat()).invert();
    for (const [i, boot] of boots.entries()) {
      const { side, at, rotation } = boot;
      const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
      const native = [thigh, knee, ankle].map(node => node.quaternion.clone());
      const pole = this.way.clone().addScaledVector(this.across, boot.sign * 0.08);
      pole.lerp(boot.knee, 1 - ease(this.age, 0, 0.17)).applyQuaternion(inverse);
      pole.lerp(new Vec3(0, -1, 0).applyQuaternion(thigh.quaternion), out);
      if (pressed && this.quiet > 0.255 && (boot.handoff || boot.duration || this.quiet > 0.43)) {
        // At a fast restart the next running contact can finish before
        // the short step has joined it, leaving both boots in the air.
        // Complete the transfer over the faster runner's shorter swing.
        const transfer = lerp(0.165, 0.13, ease(this.velocity.length(), 4.6, 5.6));
        boot.handoff = Math.min(1, boot.handoff + dt / transfer);
      }
      const weight = this.still ? ease(out, 0.9, 1) : smooth(boot.handoff);
      const target = at.clone().lerp(boot.native, weight);
      const angle = rotation.clone().slerp(boot.nativeTurn, weight);
      if (boot.handoff) {
        const high = Math.min(0.1, at.distanceTo(boot.native) * 0.35);
        target.y += high * Math.sin(Math.PI * weight);
      }
      const pivot = new Vec3(0, -boot.shape.sole, boot.shape.toe).multiplyScalar(scale);
      const toe = pivot.clone().applyQuaternion(angle).add(target);
      const roll = boot.duration ? 1 - ease(boot.time / boot.duration, 0, 0.32) : 1;
      const local = new Vec3();
      const lifted = boot.handoff ? weight < 1 || legs.feet[i].state !== 'plant' : !!boot.duration;
      for (let pass = 0; pass < 4; pass++) {
        j.hips.worldToLocal(local.copy(target));
        if (lifted) {
          // Only the support leg sets the height of the hips. In flight the heel folds
          // under him instead, with the knee carrying its bend across liftoff.
          const a = j.P.thighL, b = j.P.shinL;
          const length = (bend: number) => Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(bend));
          const rate = 16 * dt;
          const leg = local.sub(thigh.position);
          const distance = clamp(leg.length(), length(boot.bend + rate), length(Math.max(0.29, boot.bend - rate)));
          leg.setLength(distance).add(thigh.position);
        }
        reachArm(thigh, knee, j.P.thighL, j.P.shinL, local, pole, -1);
        if (lifted) {
          // A reversing body can pass over its lifted foot. Swing it around the
          // hip instead of wrenching the thigh across the pelvis.
          const down = new Vec3(0, -1, 0).applyQuaternion(thigh.quaternion);
          const sideAngle = Math.asin(clamp(down.x * boot.sign, -1, 1));
          const limit = clamp(sideAngle, -0.51, 0.77);
          if (limit !== sideAngle) {
            local.sub(thigh.position).applyAxisAngle(new Vec3(0, 0, 1), (limit - sideAngle) * boot.sign).add(thigh.position);
            reachArm(thigh, knee, j.P.thighL, j.P.shinL, local, pole, -1);
          }
        }
        ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(angle));
        if (!clampAnkle(ankle.quaternion, side === 'L', true)) break;
        // Keep the toe on the arc the step gave it, from its actual point of takeoff.
        ankle.getWorldQuaternion(angle);
        const tip = pivot.clone().applyQuaternion(angle);
        const clear = Math.min(0.02, Math.max(0, toe.y - this.ground(toe.x, toe.z)));
        const y = Math.max(target.y, this.ground(target.x, target.z) + clear - tip.y);
        target.y = y;
        target.lerp(toe.clone().sub(tip), roll);
      }
      if (boot.handoff === 1) {
        const blend = ease(out, 0.6, 1);
        thigh.quaternion.slerp(native[0], blend);
        knee.quaternion.slerp(native[1], blend);
        ankle.quaternion.slerp(native[2], blend);
        // On the first running stance the new stride can straighten the
        // loaded knee before toe-off. Take the excess reach out at the heel,
        // turning around the planted toe instead of pulling the sole back.
        const least = boot.bend - 16 * dt;
        if (legs.feet[i].state === 'plant' && knee.rotation.x < least) {
          finishPush(j, side, boot.shape, least, angle, new Vec3());
        }
      }
      const contact = contacts[i];
      boot.bend = knee.rotation.x;
      ankle.getWorldPosition(boot.shown);
      ankle.getWorldQuaternion(boot.shownTurn);
      if (boot.handoff === 1) {
        const gait = legs.feet[i];
        contact.state = gait.state;
        contact.P.copy(gait.P);
        contact.yaw = gait.yaw;
        contact.A.copy(gait.A);
        contact.B.copy(gait.B);
        contact.stance = gait.stance;
        contact.pos.copy(boot.shown);
        contact.t = gait.t;
        contact.dur = gait.dur;
        continue;
      }
      contact.state = boot.duration || boot.handoff ? 'timed' : 'plant';
      contact.P.set(at.x, this.ground(at.x, at.z), at.z);
      contact.yaw = boot.yaw;
      contact.A.copy(boot.from);
      contact.B.copy(boot.target);
      contact.pos.copy(boot.shown);
      contact.stance = boot.planted;
      contact.t = boot.duration ? boot.time / boot.duration : 0;
      contact.dur = boot.duration || dt;
    }
  }
}
