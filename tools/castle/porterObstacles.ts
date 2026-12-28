// Check the posed bodies at the cart, kitchen stair and receiving platform.
// Positions of the roots alone miss the leading knee and a swinging boot.
import { BACK, BACK_FOOT, COURT, STEP } from '../../src/data/castlePlan';
import { Vec3, type Node, type SkinnedMesh } from '../../src/engine/api/index.ts';
import { EAST_POST, WEST_POST } from '../../src/world/castle/bayWatch';
import { folkSteps, type Body } from '../../src/world/castle/folk';
import { CART } from '../../src/world/castle/freightCart';
import { DELIVERY } from '../../src/world/castle/freightRoute';
import { LOOKS } from '../../src/world/castle/looks';
import type { Role } from '../../src/world/castle/outfit';
import { BAY } from '../../src/world/castle/unload';
import { headFit, otherHats } from './headFit';
import { panelTrim } from './panelTrim';

/** Occupied points of a posed figure. The head and swinging limbs can
 * pass a wall or another body well before their roots meet. */
export function bodyProbes(node: Node) {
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

// The first piece sewn into castle cloth is the body, hem upwards. Test the
// actual skinned hem and pleats in each thigh's frame, including side steps.
function tunic(node: Node, index: number | string) {
  const { j } = node.userData.motionRig as Body;
  const mesh = node.getObjectByName('castle cloth') as SkinnedMesh;
  const { position } = mesh.geometry.attributes;
  const weights = mesh.geometry.attributes.skinWeight;
  for (let i = 0; i < weights.count; i++) {
    const sum = weights.getX(i) + weights.getY(i) + weights.getZ(i) + weights.getW(i);
    if (!(Math.abs(sum - 1) < 1e-6)) throw Error(`${index} cloth ${i} skin weights sum to ${sum}`);
  }
  const point = new Vec3(), lower = new Vec3();
  let count = 0;
  while (count < position.count && position.getY(count) < 0.95) count++;
  if (count < 120) throw Error('Missing pleated tunic');
  const legs = [j.thighL, j.thighR].map(bone => ({ bone, frame: bone.matrixWorld.clone() }));
  const shins = [j.kneeL, j.kneeR].map(bone => ({ bone, frame: bone.matrixWorld.clone() }));
  return (t: number, gap: Gap) => {
    node.updateMatrixWorld(true);
    const posed = mesh.poser();
    for (const { bone, frame } of legs) frame.copy(bone.matrixWorld).invert().multiply(mesh.matrixWorld);
    for (const { bone, frame } of shins) frame.copy(bone.matrixWorld).invert().multiply(mesh.matrixWorld);
    for (let k = 0; k < count; k++) {
      const x = position.getX(k);
      const side = x > 0 ? 0 : 1;
      posed(k, point);
      if (position.getY(k) < 0.57) {
        lower.copy(point).applyMatrix4(shins[side].frame);
        const h = -lower.y;
        if (h >= 0 && h <= j.P.shinL) {
          const radius = h < 0.1 ? 0.059 : h < 0.17 ? 0.079 : 0.073 - 0.09 * (h - 0.17);
          const d = Math.sqrt(lower.x ** 2 + lower.z ** 2) - radius;
          if (d < gap.value) {
            const where = [x, position.getY(k), position.getZ(k)].map(n => n.toFixed(2));
            gap.measure(d, index + ' shin ' + where.join(','), t);
          }
        }
      }
      point.applyMatrix4(legs[side].frame);
      const h = -point.y;
      if (h < 0 || h > 0.47) continue;
      // Hose radii and taper at the thigh and knee from dressLimbs.
      const radius = h > 0.3 ? 0.073 - (h - 0.3) * 0.015 / 0.17
        : h < 0.1 ? 0.086 + (h - 0.1) * 0.016 / 0.12 : 0.086 - (h - 0.1) * 0.065;
      const d = Math.sqrt(point.x * point.x + point.z * point.z) - radius;
      if (d >= gap.value) continue;
      const y = position.getY(k), z = position.getZ(k);
      gap.measure(d, index + ' pleat ' + [x, y, z].map(n => n.toFixed(2)).join(','), t);
    }
  };
}

/** Walk on level ward paving with the same gait as a working round.
 * Exercise a full stride, a stop, a turn in place and the walk back. */
export async function tailoringCheck(hz: number) {
  const measured: string[] = [], faults: string[] = [];
  for (const id of Object.keys(LOOKS) as Role[]) {
    const steps = folkSteps(id);
    let next = steps.next();
    while (!next.done) {
      await next.value;
      next = steps.next();
    }
    const body = next.value;
    headFit(body, id, measured, faults);
    const trim = panelTrim(body, id);
    const cloth = tunic(body.root, id), gap = new Gap();
    const goal = { x: 0, z: 0 };
    const dt = 1 / hz;
    body.root.position.set(-19.5, COURT, -29);
    for (let i = 0; i <= 7 * hz; i++) {
      const t = i * dt;
      const f = Math.min(1, Math.max(0, t - 3));
      const yaw = Math.PI * f * f * (3 - 2 * f);
      const speed = 0.95 * Math.min(1, 3 * Math.max(0, Math.min(t, Math.abs(t - 3.5) - 0.5, 7 - t)));
      goal.x = speed * Math.sin(yaw);
      goal.z = speed * Math.cos(yaw);
      body.root.rotation.y = yaw;
      body.root.position.x += goal.x * dt;
      body.root.position.z += goal.z * dt;
      body.pose(dt, t, { speed, goal, left: null, right: null, look: null, lean: 0, turn: 0 });
      cloth(t, gap);
      trim?.sample();
    }
    trim?.report(hz, measured, faults);
    measured.push('Tunic ' + gap.label);
    if (!(gap.value >= 0 && Number.isFinite(gap.value))) faults.push(id + ' exposed leg');
  }
  await otherHats(measured, faults);
  return { measured, faults };
}

/** Sample both bearers, including the waiting one, all the way through the exit. */
export function porterObstacles(crew: Node[]) {
  const bodies = crew.map(bodyProbes);
  const coats = crew.map(tunic);
  const hem = new Gap();
  let next = -Infinity;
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
        if (t >= next) coats[i](t, hem);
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
      if (t >= next) next = t + 0.049;
      if (!crew[0].visible || !crew[1].visible) return;
      for (const a of bodies[0]) for (const b of bodies[1]) {
        const gap = a.pos.distanceTo(b.pos) - a.radius - b.radius;
        if (gap < person.value) person.measure(gap, a.name + '/' + b.name, t);
      }
    },
    report(load: string, measured: string[], faults: string[]) {
      measured.push(`${load} stair ${stair.label}, pair ${person.label}, posts ${entry.label},`
        + ' scale ' + platform.label);
      measured.push(`${load} flatbed ${cart.label}, west wall ${west.label}`);
      measured.push(load + ' tunic ' + hem.label);
      if (!Number.isFinite(hem.value) || hem.value < 0) faults.push(load + ' exposed thigh');
      if (!(Math.min(stair.value, person.value, entry.value, platform.value, cart.value, west.value) >= 0))
        faults.push(load + ' obstructed bearer');
    },
  };
}
