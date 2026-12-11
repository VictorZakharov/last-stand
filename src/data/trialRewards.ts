// What each class earns by winning the Trial with that hero (Kenneth's round 19: "Add all 3 skills as reward after
// finishing trial with that character"): a skill of its class (`SkillDef.impl`), locked till that hero has won it
// (loot/earnedSkills.ts), earned once (game/trialReward.ts). Each came on a PR or a branch of its own (Hollow Star
// #1307, Moonleap, Colossus Form; the warrior's was Reaver's Return, #1322, till Kenneth: "we are doing the Colossus
// skill instead of the boomerang"), brought onto the Trials' (#1286) as Victor asked: "Because this is a trials
// skill, lets keep it on trials PR". PR 1286's preview gives each hero his earned (loot/pr1286Skills.ts).

/** each class's Trial skill, by the skill's impl */
export const TRIAL_REWARDS: Readonly<Record<string, string>> = {
  // sorted
  mage: 'hollowStar',
  ranger: 'moonleap',
  warrior: 'colossusForm',
};
