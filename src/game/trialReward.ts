// The Trial's reward (Kenneth's round 19: "Add all 3 skills as reward after finishing trial with that character"):
// the first win with a hero earns his class's Trial skill (data/trialRewards.ts), kept in his profile
// (loot/earnedSkills.ts), once. It goes onto his bar at once on the key it's made for (`SkillDef.key`), in place of
// what was there, which stays his and back in his book; the popup that says so is `ui/screens/skillEarned`.
import { G } from '../state';
import { emit } from '../events';
import { TRIAL_REWARDS } from '../data/trialRewards';
import { earnedSkills } from '../loot/earnedSkills';
import { saveLoadout } from '../loot/loadout';
import { saveProfile } from '../loot/profile';
import type { SkillDef, SkillKey } from '../types';

/** A skill earned: it, the key it went onto, and what that key held before (null: nothing). */
export interface Earned { def: SkillDef; key: SkillKey; displaced: SkillDef | null }

/** What a win's reward came to: a skill earned, none (earned before), or the class's skill not in this build. */
export type RewardRead = { earned: Earned } | { already: string } | { missing: string };

declare module '../events' {
  interface GameEvents {
    /** a skill earned by the Trial (game/trialReward.ts) */
    skillEarned: [Earned];
  }
}

/** What the last win's reward came to (`victoryScene.ts` says it in its caption). */
export const REWARD: { last: RewardRead | null } = { last: null };

/** `lab trialreward`'s canary: the earning forgotten as it's made, so a second win earns it again. */
export const REWARD_HOLD = { forget: false };

/** The hero in play's Trial skill earned, if it's his first win with it: saved, put on his bar, announced. */
export function earnTrialSkill(): RewardRead {
  return (REWARD.last = earn());
}

function earn(): RewardRead {
  const p = G.player, impl = TRIAL_REWARDS[p.cls.id];
  const def = impl ? p.cls.skills.find((s) => s.impl === impl) : undefined;
  if (!impl || !def) return { missing: impl ?? `${p.cls.id}: none named` };
  const earned = earnedSkills(G.profile);
  if (earned.includes(impl)) return { already: impl };
  if (!REWARD_HOLD.forget) earned.push(impl);
  saveProfile(G.profile);
  const key = def.key, displaced = p.skillAt(key)?.def ?? null;
  // (onto its key whatever the gear held: a skill it doesn't allow gives way to its fallback as any does)
  p.loadout[key] = impl;
  saveLoadout(p.cls, p.gear, p.loadout);
  emit('skillBound');
  const got: Earned = { def, key, displaced };
  emit('skillEarned', got);
  return { earned: got };
}
