import { saveProfile } from '../loot/profile';
import { wagonEarned } from '../loot/wagon';
import { G } from '../state';

export const hasWagonReward = (): boolean => !!G.profile && wagonEarned(G.profile);

/** The hand-in is recorded once on its hero, shared by every hero in this slot. */
export function grantWagonReward(): void {
  if (hasWagonReward()) return;
  G.profile.questWagon = { done: true };
  saveProfile(G.profile);
}
