// The skills a hero earns rather than starts with (data/trialRewards.ts: each class's Trial skill): kept in his own
// profile as the impls he has earned (`trialSkills`, beside `questTrials`, a field of its own so a save from before
// reads none), and locked from his book and his keys till then.
import { G } from '../state';
import { TRIAL_REWARDS } from '../data/trialRewards';
import type { Profile } from '../types';

/** A profile with the skills it has earned. */
type Earning = Profile & { trialSkills?: string[] };

/** The skills `profile` has earned (none in a save from before). */
export function earnedSkills(profile: Profile): string[] {
  const kept = profile as Earning;
  if (!Array.isArray(kept.trialSkills)) kept.trialSkills = [];
  return kept.trialSkills;
}

/** Whether class `classId`'s skill `impl` is one it earns and its hero in play hasn't (a partner's copy is never
 *  locked: it casts what its own game sends). */
export function skillLocked(classId: string, impl: string): boolean {
  if (TRIAL_REWARDS[classId] !== impl) return false;
  const profile = G.profile;
  if (!profile || profile.classId !== classId) return true;
  return !earnedSkills(profile).includes(impl);
}
