import { chainLink, type CleaveBeat } from '../../combat/cleaveMotion';
import { chainBody } from './swordChain';
import type { Joints } from './rig';
import { Vec3 } from '../../engine/api/index.ts';
import { syncCrowdUnder } from './crowdSync';
import { nearestLink, silhouette } from './cleaveBody';
import { SwordStroke } from '../../combat/swordStroke';
import { smooth } from '../../util';

// The resolved body may yield backwards on contact. Translate the
// entire chain, without turning the wrist or pulling a miss forward.
export function meetStroke(j: Joints, grip: Joints['handR'], frame: CleaveBeat) {
  const { partner, beat } = frame;
  const plan = frame.stroke!.plan;
  grip.updateWorldMatrix(true, false);
  const origin = j.root.getWorldPosition(new Vec3());
  grip.localToWorld(plan.from.set(0, 0.13, 0)).sub(origin);
  grip.localToWorld(plan.to.set(0, 1.12, 0)).sub(origin);
  if (!partner || beat < 0.55 || beat > 1.6) return;
  syncCrowdUnder(partner.root);
  const forward = new Vec3(0, 0, 1).transformDirection(j.root.matrixWorld);
  const p = new Vec3(), q = new Vec3();
  const hand = grip.getWorldPosition(new Vec3());
  const tip = grip.localToWorld(new Vec3(0, 1.12, 0));
  const links = silhouette(partner);
  let dz = 0;
  for (let i = 0; i < 3; i++) {
    let gap = Infinity, dot = 0;
    for (const link of links) {
      nearestLink(hand, tip, link, p, q);
      const d = p.distanceTo(q) - link.r - 0.022;
      if (d >= gap) continue;
      gap = d;
      dot = q.sub(p).normalize().dot(forward);
    }
    // Separation only. Move both ends together and never tow the
    // hand after a receding target, even on the first contact.
    if (dot < 0.5 || gap >= 0.01 || dz <= -0.26) break;
    const delta = Math.max((gap - 0.01) / dot, -0.26 - dz);
    dz += delta;
    hand.addScaledVector(forward, delta);
    tip.addScaledVector(forward, delta);
  }
  // (let forward again as the cut is spent: all in the one frame past it, the head was thrown 18 cm off its way)
  j.body.position.z += dz * (1 - smooth(Math.max(0, Math.min(1, (beat - 1.3) / 0.3)))) / j.root.scale.x;
}

const travelling = new SwordStroke(1, 1, 1.26);

export function swordPose(j: Joints, frame: CleaveBeat, speed: number) {
  const { beat, move, timing } = frame;
  const time = beat === 0 && timing ? 1 - timing.until / timing.wind : beat;
  const s = frame.stroke ??= travelling.at(time, !!move.from && move.side < 0, chainLink(move));
  const plant = 1 - 0.62 * speed;
  if (s.hew) return chainBody(j, s.hew.link, s.beat, plant);
  const hip = s.turn * 0.34 * plant;
  j.hips.rotation.y += hip;
  j.spine.rotation.y += s.turn * 0.25;
  j.chest.rotation.y += s.turn * 0.41;
  j.spine.rotation.x += s.fold;
  j.chest.rotation.z += s.bank;
  j.neck.rotation.x -= s.fold * 0.64;
  j.neck.rotation.y -= (hip + s.turn * 0.66) * 0.78;
  j.body.position.x += s.shift * plant;
  j.body.position.y -= s.sink * plant;
  j.body.position.z += s.lead * plant;
  j.shoulderL.rotation.x = s.arm;
  j.shoulderL.rotation.z = 0.47 + 0.18 * s.turn;
  j.elbowL.rotation.x = -0.94 + 0.74 * s.arm;
}
