// Check the posed bodies at the cart, kitchen stair and receiving platform.
// Positions of the roots alone miss the leading knee and a swinging boot.
import { BACK, BACK_FOOT, COURT, STEP } from '../../src/data/castlePlan';
import { Vec3, type Node } from '../../src/engine/api/index.ts';
import { EAST_POST, WEST_POST } from '../../src/world/castle/bayWatch';
import type { Body } from '../../src/world/castle/folk';
import { CART } from '../../src/world/castle/freightCart';
import { DELIVERY } from '../../src/world/castle/freightRoute';
import { BAY } from '../../src/world/castle/unload';

function points(node: Node) {
  const { j, hands } = node.userData.motionRig as Body;
  const spot = (joint: Node, name: string, radius: number, x = 0, y = 0, z = 0) =>
    ({ joint, name, radius, local: new Vec3(x, y, z), pos: new Vec3() });
  const samples = [spot(j.hips, 'hips', 0.16), spot(j.chest, 'chest', 0.174, 0, 0.08),
    spot(j.head, 'head', 0.131, 0, 0.122, 0.012), spot(j.head, 'face', 0.066, 0, 0.086, 0.099)];
  for (const s of [-1, 1]) {
    const hand = s > 0 ? hands.L : hands.R;
    const knee = s > 0 ? j.kneeL : j.kneeR;
    const boot = s > 0 ? j.ankleL : j.ankleR;
    samples.push(spot(hand.vis, 'palm', 0.055, 0, -0.061),
      spot(s > 0 ? j.elbowL : j.elbowR, 'elbow', 0.061),
      spot(s > 0 ? j.shoulderL : j.shoulderR, 'shoulder', 0.071),
      spot(j.hips, 'hip', 0.093, 0.11 * s),
      spot(knee, 'knee', 0.079), spot(boot, 'heel', 0.04, 0, 0, -0.038),
      spot(boot, 'toe', 0.05, 0, 0, 0.137));
  }
  return samples;
}

class Gap {
  value = Infinity;
  when = '';

  measure(distance: number, part: string, t: number) {
    if (distance >= this.value) return;
    this.value = distance;
    this.when = `${part}@${t.toFixed(2)}`;
  }

  get label() {
    return `${this.value.toFixed(3)}m ${this.when}`;
  }
}

function distance(at: Vec3, x: number, z: number, half: number, deep: number, height: number, bottom = 0) {
  return Math.hypot(Math.max(0, Math.abs(at.x - x) - half),
    Math.max(0, Math.abs(at.z - z) - deep), Math.max(0, at.y - COURT - height, COURT + bottom - at.y));
}

/** Sample both bearers, including the waiting one, all the way through the exit. */
export function porterObstacles(crew: Node[]) {
  const bodies = crew.map(points);
  const stair = new Gap(), person = new Gap(), entry = new Gap(), platform = new Gap();
  const stairX = BACK.wall - BACK.out * 0.5;
  const handrail = BACK.wall - BACK.out + 0.06;
  const posts = [WEST_POST, EAST_POST];
  const cart = new Gap();
  const west = new Gap();
  const deck = DELIVERY.z - (CART.tail + CART.front) / 2;
  const halfDeck = (CART.front - CART.tail) / 2;
  const tail = DELIVERY.z - CART.tail;
  return {
    sample(t: number) {
      for (let i = 0; i < crew.length; i++) {
        if (!crew[i].visible) continue;
        for (const { pos, local, joint, radius, name } of bodies[i]) {
          joint.localToWorld(pos.copy(local));
          const body = i + ' ' + name;
          const wall = BACK.wall - pos.x;
          if (wall < 1) {
            const y = pos.y - COURT;
            west.measure(Math.hypot(Math.max(0, wall - 0.36), Math.max(0, y - 1.32)) - radius, body, t);
            west.measure(Math.hypot(Math.max(0, wall - 0.451), Math.max(0, 1.5 - y, y - 1.62)) - radius,
              body + ' trim', t);
          }
          if (pos.z < tail + 0.33 && Math.abs(pos.x - DELIVERY.x) < CART.half + 0.33) {
            cart.measure(distance(pos, DELIVERY.x, deck, CART.half + 0.03, halfDeck,
              CART.floor + 0.015, CART.floor - 0.15) - radius, body + ' deck', t);
            cart.measure(distance(pos, DELIVERY.x, tail + 0.012, 0.46, 0.012,
              CART.floor + 0.015, CART.floor) - radius, body + ' lip', t);
            for (const sign of [-1, 1]) {
              cart.measure(distance(pos, DELIVERY.x + 0.375 * sign, tail + 0.033, 0.039, 0.01,
                CART.floor + 0.015, CART.floor - 0.075) - radius, body + ' brace', t);
            }
          }
          if (pos.z > BACK_FOOT - 1) {
            stair.measure(distance(pos, handrail, BACK_FOOT + 1, 0.08, 1.06, 1.42) - radius, body, t);
            for (let k = 0; k < 4; k++) {
              const z = BACK_FOOT + BACK.going * (k + 0.5);
              const rise = (k + 1) * STEP.rise;
              stair.measure(distance(pos, stairX, z, BACK.out / 2, BACK.going / 2 + 0.01, rise) - radius, body, t);
            }
          }
          if (pos.z < BAY.bar + 1) {
            for (const x of posts) {
              entry.measure(distance(pos, x, BAY.bar, 0.118, 0.193, 0.18) - radius, body, t);
              entry.measure(distance(pos, x, BAY.bar, 0.081, 0.146, 1.25) - radius, body, t);
            }
            platform.measure(distance(pos, BAY.x, BAY.z, 0.48, 0.46, BAY.floor) - radius, body, t);
            platform.measure(distance(pos, BAY.x, BAY.z + 0.57, 0.585, 0.025, 0.26) - radius, body, t);
          }
        }
      }
      if (!crew[0].visible || !crew[1].visible) return;
      for (const a of bodies[0]) for (const b of bodies[1]) {
        const gap = a.pos.distanceTo(b.pos) - a.radius - b.radius;
        if (gap < person.value) person.measure(gap, a.name + '/' + b.name, t);
      }
    },
    report(load: string, measured: string[], faults: string[]) {
      measured.push(`${load} stair ${stair.label}, pair ${person.label}, posts ${entry.label}, scale ${platform.label}`);
      measured.push(`${load} flatbed ${cart.label}, west wall ${west.label}`);
      if (!(Math.min(stair.value, person.value, entry.value, platform.value, cart.value, west.value) >= 0))
        faults.push(load + ' obstructed bearer');
    },
  };
}
