// The straight stop on the studio floor. Let the running foot land, then catch the
// chest on alternating feet. All marks use world metres, all times 60 Hz ticks.
import { Quat, Vec3 } from '../../src/engine/api/index.ts';
import { tunable } from '../../src/core/tuning';
import { clamp, lerp, smooth } from '../../src/util';
import { footShape } from '../../src/entities/models/ik';
import { reachArm, type Joints } from '../../src/entities/models/rig';
import type { RunningStep } from './runCourse';

const CTRL = tunable('catchSteps', {
  on: 1, forward: 17, interval: 12, lift: 0.125, sink: 0.036, sway: 0.026, wide: 0.165, arm: 0.24,
  carry: 1, behind: 0.225, guardLead: 0.047, soft: 1, follow: 0.34,
});
export const catching = () => !!CTRL.on;
export const softened = () => !!CTRL.soft;
const rad = Math.PI / 180;
const up = new Vec3(0, 1, 0), across = new Vec3(1, 0, 0);
const ease = (frame: number, from: number, to: number) => smooth(clamp((frame - from) / (to - from), 0, 1));
const sides = ['L', 'R'] as const;
type Side = typeof sides[number];
type Mark = { side: Side; frame: number; at: Vec3; turn: Quat };

/** Measured at the neck, so the leg solver's whole-body lean is accounted for too. */
function pitch(j: Joints, angle: number, weight: number) {
  const trunk = j.neck.getWorldPosition(new Vec3()).sub(j.hips.getWorldPosition(new Vec3()));
  const delta = (angle - Math.atan2(trunk.z, trunk.y)) * weight;
  j.spine.rotation.x += delta * 0.79;
  j.chest.rotation.x += delta * 0.49;
  j.neck.rotation.x -= delta * 0.82;
  j.head.rotation.x -= delta * 0.22;
}

export function quickStop(j: Joints, steps: RunningStep[], release: number, load: number, bare: boolean, shield: boolean) {
  const scale = j.root.scale.y;
  const soles = { L: footShape(j.ankleL, j.root), R: footShape(j.ankleR, j.root) };
  const marks: Mark[] = [];
  const end = steps[steps.length - 1].position.z;
  const soft = softened();
  const poles = { L: new Vec3(), R: new Vec3() };
  const previous = { L: new Vec3(), R: new Vec3() };
  const rotation = { L: new Quat(), R: new Quat() };
  const roll = new Quat();
  const launch = new Vec3();
  const arms = [j.shoulderL, j.elbowL, j.handL, ...(bare || shield ? [j.shoulderR, j.elbowR, j.handR] : [])];
  const follow = [j.hips, j.spine, j.chest, j.neck, j.head, ...arms].map(node => ({
    node, a: node.quaternion.clone(), b: node.quaternion.clone(),
  }));
  const waistA = j.body.position.clone(), waistB = waistA.clone();
  // Ease into filtering from the last running pose. Keep the axe arm in the shoulder's frame.
  function settle(frame: number) {
    const rate = lerp(0.86, CTRL.follow, ease(frame, 0, 9));
    for (const { node, a, b } of follow) {
      a.slerp(node.quaternion, rate);
      b.slerp(a, rate);
      node.quaternion.copy(b);
    }
    const adopt = marks.length ? ease(frame, marks[1].frame, marks[1].frame + 7) : 0;
    waistA.lerp(j.body.position, lerp(1, 0.48, adopt));
    waistB.lerp(waistA, lerp(1, 0.48, adopt));
    j.body.position.copy(waistB);
  }
  function plan(frame: number) {
    const hip = j.hips.getWorldPosition(new Vec3());
    const pair = sides.map(side => {
      const ankle = j[`ankle${side}`];
      return { side, frame, at: ankle.getWorldPosition(new Vec3()), turn: ankle.getWorldQuaternion(new Quat()) };
    });
    const [first, air] = pair.sort((a, b) => b.at.z - a.at.z);
    const { sole, heel, toe } = soles[first.side];
    const gap = Math.min(...[-heel, toe].map(z => new Vec3(0, -sole, z).multiplyScalar(scale).applyQuaternion(first.turn).y + first.at.y));
    if (gap > 0.014 || first.at.z < hip.z + 0.12) {
      for (const { side, at, turn } of pair) {
        previous[side].copy(at);
        rotation[side].copy(turn);
      }
      return;
    }
    if (soft) {
      if (frame) {
        launch.copy(air.at).sub(previous[air.side]);
        roll.copy(rotation[air.side]).invert().multiply(air.turn);
      }
      for (const { side } of pair) {
        const origin = j[`thigh${side}`].getWorldPosition(new Vec3());
        j[`knee${side}`].getWorldPosition(poles[side]).sub(origin).normalize();
      }
    }
    marks.push(air, first);
    const count = frame < 7 ? 4 : 3;
    let hit = frame;
    for (let i = 1; i <= count; i++) {
      const side = i % 2 ? air.side : first.side;
      const sign = side === 'L' ? 1 : -1;
      hit += Math.max(9, CTRL.interval - (i - 1) * 2) + (soft ? 1 : 0);
      const place = steps[Math.min(steps.length - 1, release + hit)];
      const z = i === count ? end - 0.075 : i === count - 1 ? end + 0.115 :
        Math.min(end - 0.205, place.position.z + 0.025 * place.speed);
      const at = new Vec3(sign * (CTRL.wide + 0.022 * load), soles[side].sole * scale, z);
      marks.push({ side, frame: hit, at, turn: new Quat().setFromAxisAngle(up, sign * 0.12) });
    }
  }
  /** A heel comes off a fixed toe. Recover low, then come down quickly onto the new mark. */
  function move(side: Side, frame: number) {
    const own = marks.filter(mark => mark.side === side);
    const last = own.filter(mark => mark.frame <= frame).at(-1)!;
    const next = own.find(mark => mark.frame > frame);
    const at = last.at.clone(), turn = last.turn.clone();
    const { sole, heel: rear, toe } = soles[side];
    if (last === marks[1]) {
      const plant = ease(frame, last.frame, last.frame + 3);
      const front = new Vec3(0, 0, 1).applyQuaternion(turn);
      turn.slerp(new Quat().setFromAxisAngle(up, Math.atan2(front.x, front.z)), plant);
      at.y = lerp(at.y, scale * sole, plant);
    }
    if (!next) return { side, at, turn };
    const firstSwing = last === marks[0];
    const otherDown = marks[marks.indexOf(next) - 1].frame;
    const start = firstSwing ? last.frame : otherDown + (soft ? 0 : 1);
    const t = clamp((frame - start) / (next.frame - start), 0, 1);
    const travel = next.at.z - at.z;
    if (soft && firstSwing) {
      // Match the departing foot's velocity. One arc from this raised heel to contact,
      // with a level tangent on arrival. An extra lift halfway made it dip twice.
      const duration = next.frame - start;
      const phase = smooth(t) + 0.5 * t * t * (1 - t) ** 2;
      at.lerp(next.at, phase).addScaledVector(launch, duration * t * (1 - t) ** 2);
      turn.slerp(next.turn, smooth(t)).multiply(new Quat().slerp(roll, duration * t * (1 - t) ** 4));
      const low = Math.max(...[-rear, toe].map(z => -new Vec3(0, -sole, z).multiplyScalar(scale).applyQuaternion(turn).y));
      const arc = Math.sin(Math.PI * t) ** 1.65;
      at.y = Math.max(low + CTRL.lift * 0.56 * arc, at.y + CTRL.lift * 0.55 * arc);
      return { side, at, turn };
    }
    const heel = firstSwing ? 0 : clamp(travel, 0.05, 0.48) * ease(frame, start - 5, start) * (1 - smooth(t));
    if (heel) {
      const pivot = new Vec3(0, -sole, toe).multiplyScalar(scale);
      at.add(pivot.clone().applyQuaternion(turn));
      turn.multiply(new Quat().setFromAxisAngle(across, heel));
      at.sub(pivot.applyQuaternion(turn));
    }
    const u = firstSwing ? t * (0.62 + t * (1.76 - 1.38 * t)) : smooth(t);
    at.lerp(next.at, u);
    turn.slerp(next.turn, firstSwing ? ease(t, 0.04, 0.91) : smooth(t));
    const lift = CTRL.lift * (0.72 + 0.28 * clamp(travel, 0, 1));
    // Follow the low end of the sole through the roll. A level ankle path skims the toe along the floor.
    const floor = Math.max(...[-rear, toe].map(z => -new Vec3(0, -sole, z).multiplyScalar(scale).applyQuaternion(turn).y));
    const arc = Math.sin(Math.PI * t) ** (soft ? 1.8 : 1.6);
    at.y = Math.max(at.y, floor + lift * arc);
    return { side, at, turn };
  }
  return (frame: number) => {
    if (!marks.length) plan(frame);
    const first = marks[1]?.frame ?? frame;
    const last = marks.at(-1)?.frame ?? frame + 40;
    const weight = ease(frame, 0, 6) * (1 - ease(frame, last + 1, last + 25));
    const aim = lerp(10.5, CTRL.forward + 2 * load, ease(frame, 0, 14)) * (1 - 0.32 * ease(frame, first + 6, last));
    pitch(j, aim * rad, soft ? 1 - ease(frame, last, last + 26) : weight);
    if (!marks.length) {
      if (soft) {
        const hips = j.hips.quaternion.clone();
        settle(frame);
        j.hips.quaternion.copy(hips);
      }
      return;
    }
    const take = ease(frame, first, first + (soft ? 8 : 5));
    let press = 0, toSide = 0;
    for (const hit of marks.slice(1)) {
      const since = frame - hit.frame;
      press += soft ? 0.64 * ease(since, -4, 3) * (1 - ease(since, 3, 10)) : ease(since, -1, 2) * (1 - ease(since, 2, 8));
      toSide += (hit.side === 'L' ? 1 : -1) * (soft ? ease(since, -7, 0) * (1 - ease(since, 0, 10)) :
        ease(since, -4, 1) * (1 - ease(since, 1, 9)));
    }
    const feet = sides.map(side => move(side, frame));
    const waist = j.hips.getWorldPosition(new Vec3());
    const until = 1 - ease(frame, last + 4, last + 24);
    const low = (0.1 + 0.025 * load) * (1 - 0.52 * ease(frame, first + 4, last));
    const hipY = (j.P.hipY - 0.02) * scale - until * (low + press * CTRL.sink);
    j.body.position.y += take * (hipY - waist.y) / scale;
    // Carry the pelvis through the short steps. The normal stop sits back behind both feet until idle.
    const behind = (shield ? -CTRL.guardLead : CTRL.behind) * (1 - ease(frame, first + 1, last - 6));
    const over = j.root.position.z - behind;
    j.body.position.z += ease(frame, first, first + 9) * CTRL.carry * (over - waist.z) / scale;
    j.body.position.x += take * CTRL.sway * toSide / scale;
    j.shoulderL.rotation.x += toSide * CTRL.arm * take * (shield ? 0.18 : 1);
    if (bare) j.shoulderR.rotation.x -= toSide * CTRL.arm * take;
    if (soft) {
      const hips = j.hips.quaternion.clone();
      settle(frame);
      j.hips.quaternion.slerp(hips, 1 - take);
    }
    // Yield at the hips when the leg would otherwise pull the supporting boot off the ground.
    const reach = (j.P.thighL + j.P.shinL) * scale * 0.994;
    for (const { side, at } of feet) {
      const d = j[`thigh${side}`].getWorldPosition(new Vec3()).sub(at);
      const high = Math.sqrt(Math.max(0, reach ** 2 - d.x ** 2 - d.z ** 2));
      j.body.position.y -= Math.max(0, d.y - high) / scale;
    }
    for (const { side, at, turn } of feet) {
      const thigh = j[`thigh${side}`], knee = j[`knee${side}`], ankle = j[`ankle${side}`];
      // Use the bend already in the knee, then steer forward. A raised heel can put
      // the boot's forward axis almost straight down, flipping the knee at takeover.
      const pole = new Vec3(side === 'L' ? 0.08 : -0.08, 0, 1);
      if (soft) pole.lerp(poles[side], 1 - ease(frame, first, first + 11));
      else pole.applyQuaternion(turn);
      pole.applyQuaternion(j.hips.getWorldQuaternion(new Quat()).invert());
      reachArm(thigh, knee, j.P.thighL, j.P.shinL, j.hips.worldToLocal(at), pole, -1);
      ankle.quaternion.copy(knee.getWorldQuaternion(new Quat()).invert().multiply(turn));
    }
  };
}
