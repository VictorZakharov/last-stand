// Keep the same planted feet as the heroes. A free forearm trails the shoulder,
// then carries on a little after the upper arm has started its return.
import type { Worker } from '../../data/farmLife';
import type { Resident } from '../../data/neighbourTalk';
import type { FolkGait } from './folkGait';
import type { Joints } from './rig';

// Filter the short knee and ankle corrections that are useful during combat but
// look twitchy at an unhurried pace. The foot solver still owns every contact.
export const VILLAGE_WALK = { feet: 31, body: 16, soft: 0.027, shoe: 0.08 };

const swing: Record<Worker | Resident, number> = {
  bram: 1.08, ena: 0.97, fenn: 0.73, lark: 1.22, mara: 0.86, marketGardener: 0.94,
  nessa: 1.04, orrin: 0.81, pip: 1.29, stockman: 0.89,
};

export function villageStride(j: Joints, gait: FolkGait, id: Worker | Resident, loaded: boolean) {
  const amount = gait.amt;
  if (!amount) return;
  const lead = gait.armSwing(), follow = gait.armSwing(0.43), lag = gait.armSwing(0.81);
  const energy = swing[id] * (loaded ? 0.76 : 1);
  const brisk = Math.min(1, Math.max(0, gait.speed - 1.17));
  // Stabilise the line of sight as the chest turns. Take a shorter arm swing
  // under a load, and fold the elbow more when hurrying across the green.
  j.neck.rotation.y -= 0.069 * lead;
  const support = gait.armSwing(Math.PI / 2);
  j.spine.rotation.z += 0.017 * support * energy;
  j.chest.rotation.y += 0.034 * (follow - lead);
  j.neck.rotation.z -= 0.014 * support;
  j.spine.rotation.x += 0.047 * brisk;
  for (const s of [1, -1]) {
    const arm = s > 0 ? j.shoulderL : j.shoulderR;
    const fore = s > 0 ? j.elbowL : j.elbowR;
    const hand = s > 0 ? j.handL : j.handR;
    arm.rotation.x = arm.rotation.x * energy + s * (follow - lead) * 0.074 * energy;
    arm.rotation.z += s * 0.044 * amount + 0.034 * lead * energy;
    fore.rotation.x += (s * (follow - lead) * 0.16 + 0.077 * amount - 0.19 * brisk) * energy;
    hand.rotation.x += s * 0.13 * (lag - lead) * energy;
    hand.rotation.z -= 0.04 * follow;
  }
}
