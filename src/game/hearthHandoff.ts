// The first part of the handoff is staged beside the library fire. Freeze the
// scholar's rounds and borrow his live rig, including its hands and speaking face.
import { Quat, Vec3 } from '../engine/api';
import { clamp, smooth } from '../util';
import type { Scholar } from '../entities/models/scholar';
import { scholarTalk } from '../world/houses/library';
import { LOCK, RELIC, type HearthKey } from '../world/trials/hearthKey';
import { KEY_SIZE } from '../world/trials/sunkenKey';

const ease = (t: number, a: number, b: number) => smooth(clamp((t - a) / (b - a), 0, 1));
const v = (x: number, y: number, z: number) => new Vec3(x, y, z);
const up = v(0, 1, 0);
export const HANDOFF = 14.3;
// Distance from the wrist to the key's centre. The compass points extend
// 53 mm from the bow's centre, so leave the nearest point 25 mm past the wrist.
export const KEY_REST = KEY_SIZE.long / 2 - KEY_SIZE.ring + 0.053 + 0.025;
export const HEARTH = { click: 8.54, opens: 8.88, open: 10.66, lifts: 11.92, seated: 13.14 };
// The bow, 8 mm thick, sits between index pad and thumb. Its shaft
// follows the fingers (-Y in hand space), including the wrist's quarter turn.
const pinch = { board: 0.019, thick: 0.008, end: 0.078 };
const bow = v(0.029, -0.103, -pinch.board - pinch.thick / 2);
const alongFingers = new Quat().setFromAxisAngle(v(0, 0, 1), -Math.PI / 2);

export function atHearth(s: Scholar, cache: HearthKey) {
  const { frame, latch, plain, slab } = cache;
  const { root, act } = s;
  const before = { ...act }, home = root.position.clone(), facing = root.quaternion.clone();
  const right = s.hands[1].vis;
  const world = (p: Vec3) => frame.localToWorld(p);
  const dir = (p: Vec3) => p.transformDirection(frame.matrixWorld);
  const slabHome = slab.position.clone();
  const hand = new Vec3();
  const resting = new Quat();
  const frameInv = frame.getWorldQuaternion(new Quat()).invert();
  const plainGrip = LOCK.clone().add(v(0, 0, 0.091));
  const relative = root.parent!.getWorldQuaternion(new Quat()).invert().multiply(frame.getWorldQuaternion(new Quat()));
  let active = false;

  function stop(): void {
    if (!active) return;
    active = false;
    scholarTalk.atFire = false;
    Object.assign(act, before);
    root.position.copy(home);
    root.quaternion.copy(facing);
    plain.visible = false;
    latch.rotation.z = 0;
    slab.position.copy(slabHome);
  }

  function step(t: number, dt: number): void {
    if (t >= HANDOFF) { stop(); return; }
    active = scholarTalk.atFire = true;
    const lift = ease(t, 0.23, 1.38), turn = ease(t, 5.44, 7.15);
    const insert = ease(t, 7.36, 7.99), twist = ease(t, 8.03, HEARTH.click);
    const letGo = ease(t, 8.72, 9.39), reach = ease(t, 10.51, 12.35);
    const offer = ease(t, 12.76, 14.21);
    const yaw = 0.42 + 2.36 * turn - 0.85 * reach - 0.74 * offer;
    root.position.copy(root.parent!.worldToLocal(world(v(-0.93, 0, 1.425))));
    root.quaternion.copy(relative).multiply(new Quat().setFromAxisAngle(up, yaw));
    const glance = ease(t, 1.4, 1.95) * (1 - ease(t, 5.05, 5.75));
    const look = v(-0.87, 1.03 + 0.39 * lift, 1.94).lerp(v(-0.21, 1.49, 2.87), glance)
      .lerp(LOCK, turn).lerp(RELIC, letGo).lerp(v(-0.46, 1.35, 1.5), offer);
    // Swing the wrist clear of his robe on the way to the lock, then open
    // the same palm beneath the hidden key as it leaves the two hooks.
    const chuckle = Math.sin((t - 4.32) * 17) * ease(t, 4.32, 4.54) * (1 - ease(t, 4.79, 5.24));
    look.y += 0.048 * chuckle;
    const socket = plainGrip.clone().add(v(0, 0, 0.135 * (1 - insert)));
    const axis = v(0, 0, 1);
    const angle = -twist * Math.PI / 2;
    const offset = v(bow.z, bow.x, bow.y).applyAxisAngle(axis, angle);
    const wrist = v(-1.065, 1.01, 1.62).lerp(v(-0.91, 1.26 + 0.006 * chuckle, 1.83), lift)
      .lerp(socket.clone().sub(offset), turn);
    wrist.x += Math.sin(turn * Math.PI) * 0.36;
    wrist.lerp(v(-0.62, 1.01, 1.3), letGo)
      .lerp(v(-0.49, 1.095, 1.045), reach).lerp(v(-0.55, 1.28, 1.65), offer);
    const fingers = v(0.37, 0.87, 0.34).lerp(v(0, 0, -1), turn).lerp(v(0.96, 0, -0.42), reach)
      .lerp(v(0.82, 0.04, 0.52), offer).normalize();
    const palm = v(0.88, -0.45, -0.24).lerp(v(-1, 0, 0), turn).applyAxisAngle(axis, angle).normalize();
    Object.assign(act, {
      sit: 0, walk: 0, lean: 0, handL: null, reachL: 0, flatL: null, flatR: null, pinchL: null, pinchR: t < 8.72 ? pinch : null,
      reachR: 1, grip: 1 - letGo, handR: { at: world(wrist), palm: dir(palm), fingers: dir(fingers) },
    });
    // Scholar.update takes a position at the feet and adds eye height.
    look.y -= 1.55;
    s.update(dt, world(look), true, scholarTalk.lines);
    // Pinch the ring with index and thumb only. The other three fingers
    // fold back progressively instead of lying straight across the iron.
    const hold = 1 - ease(t, 8.72, 9.2);
    const index = s.hands[1].f[0].j;
    index[0].rotation.z += (0.36 - index[0].rotation.z) * hold;
    for (let i = 0; i < 4; i++) {
      const joints = s.hands[1].f[i].j;
      const curl = 0.7 + i * 0.15;
      for (let j = 0; j < 3; j++) {
        const joint = joints[j].rotation;
        const bend = i === 0 ? [0.24, 1.35, 1.04][j] : (j === 1 ? 1.25 : 0.8) * curl;
        joint.x += (bend - joint.x) * hold;
      }
    }
    right.updateWorldMatrix(true, false);
    right.getWorldQuaternion(resting).multiply(alongFingers);
    hand.copy(right.localToWorld(v(0, 0, -0.034))).addScaledVector(v(1, 0, 0).applyQuaternion(resting), KEY_REST);
    plain.visible = true;
    // Once seated, the lock constrains the shaft while he releases his grip.
    const seated = ease(t, 7.36, 7.89);
    plain.position.copy(frame.worldToLocal(right.localToWorld(bow.clone()))).lerp(socket, seated);
    const locked = new Quat().setFromAxisAngle(axis, angle).multiply(new Quat().setFromAxisAngle(up, Math.PI / 2));
    plain.quaternion.copy(frameInv).multiply(resting).slerp(locked, seated);
    latch.rotation.z = angle;
    // The stone clears its neighbours before sliding over the next block.
    slab.position.z = slabHome.z + 0.074 * ease(t, HEARTH.opens, 9.32);
    slab.position.x = slabHome.x + 0.475 * ease(t, 9.32, HEARTH.open);
  }

  function relic(t: number, target: Vec3): Vec3 {
    const lift = ease(t, HEARTH.lifts, 12.34), out = ease(t, 12.21, HEARTH.seated);
    const from = world(RELIC.clone().add(v(0, 0.045 * lift, 0.17 * out)));
    target.copy(from).lerp(hand, out);
    target.y += Math.sin(out * Math.PI) * 0.047;
    return target;
  }

  return { step, stop, world, relic, resting };
}
