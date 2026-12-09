// What each class earns by winning the Trial with that hero (Kenneth's round 19: "Add all 3 skills as reward after
// finishing trial with that character"): a skill of its class (`SkillDef.impl`), locked till that hero has won it
// (loot/earnedSkills.ts), earned once (game/trialReward.ts). A skill named here that the class doesn't list yet (each
// of these came on a PR of its own) is earned by nothing till it does: the table names it ahead.

/** each class's Trial skill, by the skill's impl */
export const TRIAL_REWARDS: Readonly<Record<string, string>> = {
  // sorted
  mage: 'hollowStar',
  ranger: 'moonleap',
  warrior: 'reaversReturn',
};
