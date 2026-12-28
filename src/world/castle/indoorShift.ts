// The two landings belong to separate rooms, so read the same host clock
// at either end. A late last basket keeps both pairs until the handoff.
import { Quat, Vec3, type Node } from '../../engine/api/index.ts';
import { reachArm } from '../../entities/models/rig';
import { clamp, smooth } from '../../util';
import { arch, indoorRoute, onStone, radius, rise, type Station, type Walk } from './cellarDeliveryRoute';
import type { Body } from './folk';
import { CASTLE_BOOT } from './limbwear';
import type { Portage, PorterMark, Porters } from './porter';
import { stairSwing } from './stairSwing';

const foot = new Vec3(), target = new Vec3(), pole = new Vec3();
const yaw = new Quat(), hips = new Quat(), sole = new Quat();
const ease = (v: number) => smooth(clamp(v, 0, 1));

function tread(s: number, sign: number, leaving: boolean, i: number, scale: number) {
  const from = i + 2 * Math.floor((s - i - 0.5) / 2);
  const t = clamp(s - from - 0.5, 0, 1);
  const u = sign > 0 ? ease((t - 0.22) / 0.78) : ease(t / 0.78);
  // Only a single riser on the transfer from the landing. Keep the
  // trailing toe on the level until the rest of the shoe is over it.
  const interval = from === -1 ? 0.36 : 0.68;
  const v = sign > 0 ? ease(t / interval) : 1 - ease((1 - t) / interval);
  const y0 = Math.max(0, from), y1 = Math.max(0, from + 2);
  const height = sign * rise * (y0 + (y1 - y0) * v) + 0.08 * Math.sin(t * Math.PI) ** 2;
  const r = radius + (i ? 1 : -1) * sign * (leaving ? 0.098 : -0.098);
  const a = onStone(sign, from + u * 2, r);
  const facing = a.yaw + (leaving ? 0 : Math.PI);
  target.set(a.x - 0.054 * Math.sin(facing), height + CASTLE_BOOT.sole * scale + 0.004,
    a.z - 0.054 * Math.cos(facing));
  return facing;
}

/** Place each foot along its own arc. Lead with the knee when ascending
 * and clear the nosing heel-first on the way down. The return at dawn
 * follows the same landing in reverse, with the boots pointing forward. */
function wind({ j, gait }: Body, s: number, sign: number, leaving: boolean) {
  const share = ease((s + 2.25) / 1.57);
  if (!share) return;
  const move = (-0.156 - j.body.position.y) * share;
  j.body.position.y += move;
  j.hips.getWorldQuaternion(hips).invert();
  j.root.getWorldQuaternion(yaw);
  pole.set(0, 0, 1).applyQuaternion(yaw).applyQuaternion(hips);
  for (const i of [0, 1]) {
    const thigh = i ? j.thighR : j.thighL, knee = i ? j.kneeR : j.kneeL, ankle = i ? j.ankleR : j.ankleL;
    const scale = j.root.scale.y;
    const facing = tread(s, sign, leaving, i, scale);
    ankle.getWorldPosition(foot);
    foot.y -= move * scale;
    ankle.getWorldQuaternion(sole);
    j.root.parent!.localToWorld(target);
    j.hips.worldToLocal(foot.lerp(target, share));
    reachArm(thigh, knee, j.P.thighL, j.P.shinL, foot, pole, -1, 0.001);
    yaw.setFromAxisAngle(target.set(0, 1, 0), facing);
    ankle.quaternion.copy(thigh.quaternion).multiply(knee.quaternion).invert().multiply(hips).multiply(sole.slerp(yaw, share));
  }
  stairSwing(j, share, gait.speed);
}

export function indoorShift(parent: Node, team: Porters, room: Station, posts: readonly PorterMark[]) {
  const route = indoorRoute(room, posts);
  const turret = parent.getObjectByName('keep southwest arch');
  let sleeping = false, last = -Infinity, previous = -Infinity;
  return (dt: number, clock: number, job: Portage, index: number, time: number, closed: number | undefined) => {
    const leaving = closed !== undefined && closed >= 0;
    const t = leaving ? closed - route.close : time - route.start;
    const away = leaving ? t > route.span : t < 0;
    const changing = leaving ? t >= 0 : closed !== undefined && index === 0 && t < route.span;
    if (changing && away) {
      if (!sleeping) team.pose(dt, clock, null);
      last = -Infinity;
      sleeping = true;
      return;
    }
    sleeping = false;
    if (!changing) {
      for (const person of team.crew) person.userData.householdStair = false;
      team.pose(dt, clock, job);
      last = -Infinity;
      return;
    }
    if (dt === 0 && clock === last && previous === t) return;
    last = clock;
    previous = t;
    const crew: Walk[] = [route.at(0, t, leaving), route.at(1, t, leaving)];
    team.pose(dt, clock, { ...job, crew }, (i, body) => {
      const { x, z, shown, stair } = crew[i];
      // The camera can cut away the whole turret. The man behind its
      // threshold follows the same cut as the stone beneath his feet.
      const beyond = (x - arch.x) * Math.sin(arch.turn) + (z - arch.z) * Math.cos(arch.turn) < -0.5;
      body.root.visible = shown && !(beyond && turret && !turret.visible);
      body.root.userData.householdStair = beyond;
      if (stair !== undefined && shown) wind(body, stair, room === 'cellar' ? 1 : -1, leaving);
    });
  };
}
