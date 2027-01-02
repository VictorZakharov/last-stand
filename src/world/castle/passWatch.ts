// An outer watchman stays on the bridge side of the bars. He can inspect
// the load without admitting the driver or crossing the lane of the cart.
import { visitor } from './visitor';
import { WALLS } from '../../data/castlePlan';
import { Node, Vec3 } from '../../engine/api/index.ts';
import { poseHand } from '../../entities/models/hands';
import { clamp, smooth } from '../../util';
import { keepApart } from '../rooms';
import type { Body } from './folk';
import { DELIVERY, droverAt, freightAt } from './freightRoute';
import { GATE_POSTS, onGatehouse } from './gateView';
import { postTalk } from './postTalk';

export const WATCHMAN = GATE_POSTS.bridge;
const ease = (u: number) => smooth(clamp(u, 0, 1));
export const beat = (t: number, a: number, b: number, rise = 0.65) =>
  ease((t - a) / rise) * ease((b - t) / rise);

/** Glance across at the actual cart. Ease home once it passes a shoulder. */
export function passingLoad(t: number, body: Body, eye: Vec3) {
  if (t < DELIVERY.begins || t >= DELIVERY.gone) return null;
  const p = freightAt(t);
  const at = body.root.position;
  const dx = p.ax - at.x, dz = p.az - at.z;
  const d = Math.hypot(dx, dz);
  if (d > 7.8 || Math.abs(at.y) > 9) return null;
  // Test the line from eye to cargo where it crosses the roof plane.
  // A hidden load must not take priority over a visitor up on the walk.
  if (at.y === WALLS.top && onGatehouse(at.x, at.z)) {
    const edge = 1.6 / (WALLS.top + 1.6 - 1.17);
    if (onGatehouse(at.x + dx * edge, at.z + dz * edge)) return null;
  }
  const yaw = body.root.rotation.y;
  const angle = Math.atan2(dx, dz) - yaw;
  const a = Math.atan2(Math.sin(angle), Math.cos(angle));
  if (Math.abs(a) > 2.1) return null;
  const limit = 59 * Math.PI / 180;
  const face = yaw + clamp(a, -limit, limit) * ease((7.8 - d) / 1.7) * ease((2.1 - Math.abs(a)) / 0.72);
  return eye.set(at.x + d * Math.sin(face), 1.17 + 0.2 * at.y, at.z + d * Math.cos(face));
}

export function passWatch(parent: Node, body: Body) {
  const { root } = body;
  const chat = postTalk(body, 'bridge');
  root.name = 'bridge watch';
  root.position.set(WATCHMAN.x, 0, WATCHMAN.z);
  root.rotation.y = -1.07;
  parent.add(root);
  keepApart(root);
  const right = new Vec3(), eye = new Vec3();
  let clock = 0;
  return (dt: number, t: number) => {
    clock += dt;
    const examine = beat(t, -20.3, -17.7);
    const ask = beat(t, -20.7, -18.2);
    const wave = beat(t, -14.8, -12.6);
    const answer = beat(t, -15.7, -14.5, 0.46);
    let look = passingLoad(t, body, eye) ?? visitor(root, eye);
    if (t > -23 && t < -9.8) {
      const p = freightAt(t), man = droverAt(t, p);
      look = eye.set(man.x + examine * (p.ax - man.x), 1.62 - examine * 0.64,
        man.z + examine * (p.az - man.z) - wave * 1.6);
    }
    // He indicates the bed, hears the answer, then signals up to the winch.
    right.set(-0.31 - ask * 0.17 + wave * 0.08,
      0.96 + 0.29 * ask + 0.78 * wave, 0.07 + ask * 0.26 + wave * 0.31);
    chat.step(dt, t < -23 || t > -9.8);
    chat.pose(dt, clock, { speed: 0, goal: null, look, right, left: null,
      turn: 0.19 * examine - 0.27 * wave, lean: 0.025 + 0.075 * examine,
      nod: 0.11 * answer - wave * 0.21 });
    poseHand(body.hands.L, 0.39, 0.08);
    poseHand(body.hands.R, 0.41 - 0.28 * (ask + wave), 0.08);
  };
}
