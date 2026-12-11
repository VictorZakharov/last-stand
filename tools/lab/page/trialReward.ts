// `lab trialreward`: the Trial's reward (Kenneth's round 19: each class earns its Trial skill once, on its first win
// with that hero). Each class's skill named in `TRIAL_REWARDS` is said wired (the class lists it) or missing, a
// problem (each came on a PR of its own, brought onto the Trials'). The way it's earned is then held with the hero's
// own class's skill (a stand-in, the last on its key, only where it's missing):
// - before a win it's locked: out of his book, off its key (the key given its own skill before it, or nothing), and
//   no binding takes it;
// - the win (`wonTrial`) earns it: in his profile as saved, on its key in his bar and his saved loadout, the skill
//   it displaced (bound there for the check) still his, in his book;
// - its card shows by itself after the win, on its first step naming the skill, Next to the second, Got it away;
// - a second win earns nothing.
// Its canary forgets the earning (`REWARD_HOLD.forget`), so the second win earns it again: that must be caught.
import type { Lab, Report } from './lab';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { TRIAL_REWARDS } from '../../../src/data/trialRewards';
import { CLASSES } from '../../../src/data/classes/index';
import { earnedSkills } from '../../../src/loot/earnedSkills';
import { loadProfile } from '../../../src/loot/profile';
import { loadLoadout } from '../../../src/loot/loadout';
import { wonTrial } from '../../../src/game/trialsQuest';
import { REWARD_HOLD, type Earned } from '../../../src/game/trialReward';
import { on } from '../../../src/events';
import { nextSkillEarned, skillEarnedStep } from '../../../src/ui/screens/skillEarned/skillEarned';

/** frames the card may take to show after a win where he stands (its wait, `SHOW_AFTER`, is 1.2 s) */
const CARD_FRAMES = 150;

/** What `lab trialreward` is asked. */
export interface TrialRewardOptions { canary: boolean }

/** Each class's reward, wired or missing in this tree (a missing one into `problems`). */
function wiring(problems: string[]): string[] {
  return Object.entries(TRIAL_REWARDS).map(([id, impl]) => {
    const cls = CLASSES[id as keyof typeof CLASSES];
    const def = cls?.skills.find((s) => s.impl === impl);
    if (!def) problems.push(`${id}'s Trial skill ${impl} is not among its skills`);
    return `${id}: ${impl} ${def ? `wired (${def.name}, key ${def.key})` : 'missing (not among its skills in this tree)'}`;
  });
}

/** The Trial's reward earned once, held on the hero in play. */
export async function trialReward(lab: Lab, options: TrialRewardOptions): Promise<Report> {
  await toVillage(lab);
  const problems: string[] = [], lines = wiring(problems);
  const p = G.player, cls = p.cls, table = TRIAL_REWARDS as Record<string, string>;
  const real = table[cls.id];
  // (his class's own skill; where it's missing, a stand-in: the last skill listed on key 3)
  const own = cls.skills.find((s) => s.impl === real);
  const key = own?.key ?? '3';
  const standIn = own ?? cls.skills.filter((s) => s.key === key).pop();
  const other = cls.skills.find((s) => s.key !== key && s.key !== 'q' && p.usable(s));
  if (!standIn || !other) return { text: lines.join('\n'), problems: [`${cls.id}: no skill on key ${key} to stand in`] };
  const heard: Earned[] = [];
  const off = on('skillEarned', (got) => heard.push(got));
  table[cls.id] = standIn.impl;
  REWARD_HOLD.forget = options.canary;
  try {
    earnedSkills(G.profile).length = 0;
    p.resetLoadout();
    // locked: out of the book, off its key, unbindable
    const inBook = [...p.known.values()].some((k) => k.def.impl === standIn.impl && !p.locked(k.def.impl));
    const onKey = p.skillAt(key)?.def.impl ?? null;
    p.bind(key, standIn.impl);
    const bound = p.skillAt(key)?.def.impl === standIn.impl;
    lines.push(`${cls.id}, ${standIn.impl} on ${key}: before a win in his book ${inBook}, on ${key} `
      + `${onKey ?? 'nothing'}, a binding took it ${bound}`);
    if (inBook || onKey === standIn.impl || bound) problems.push(`before a win ${standIn.impl} was his (book ${inBook}, key ${onKey}, bound ${bound})`);
    p.bind(key, other.impl);
    await lab.step(2);
    // the win
    wonTrial();
    await lab.step(2);
    const got = heard[0];
    const saved = loadProfile(cls.id) as { trialSkills?: string[] };
    const cookie = loadLoadout(cls, p.gear)[key];
    const nowOn = p.skillAt(key)?.def.impl ?? null;
    const displacedKept = p.known.has(other.impl) && !p.locked(other.impl);
    lines.push(`won: earned ${got?.def.impl ?? 'nothing'} on ${got?.key ?? '-'}, displacing ${got?.displaced?.impl ?? 'nothing'}; `
      + `on ${key} now ${nowOn}, saved loadout ${cookie}, saved profile ${JSON.stringify(saved.trialSkills ?? [])}, `
      + `${other.impl} still his ${displacedKept}`);
    if (got?.def.impl !== standIn.impl) problems.push(`the win earned ${got?.def.impl ?? 'nothing'}, not ${standIn.impl}`);
    if (got && got.displaced?.impl !== other.impl) problems.push(`the earning said it displaced ${got.displaced?.impl}, not ${other.impl}`);
    if (nowOn !== standIn.impl) problems.push(`after the win ${key} fires ${nowOn}, not ${standIn.impl}`);
    if (cookie !== standIn.impl) problems.push(`the saved loadout has ${cookie} on ${key}`);
    if (!saved.trialSkills?.includes(standIn.impl)) problems.push('the saved profile has not earned it');
    if (!displacedKept) problems.push(`${other.impl}, displaced, is no longer his`);
    // its card, by itself
    let shownAt = -1;
    for (let frame = 0; frame < CARD_FRAMES && shownAt < 0; frame++) {
      await lab.step(1);
      if (skillEarnedStep() === 1) shownAt = frame;
    }
    const named = document.querySelector('#skill-earned .se-name')?.textContent ?? '';
    lines.push(`its card: shown ${shownAt < 0 ? 'never' : `after ${shownAt} frames`}, naming "${named}"`);
    if (shownAt < 0) problems.push('the card never showed after the win');
    else if (named !== standIn.name) problems.push(`the card named "${named}", not "${standIn.name}"`);
    nextSkillEarned();
    const second = skillEarnedStep();
    nextSkillEarned();
    lines.push(`Next: step ${second}; Got it: ${skillEarnedStep() === 0 ? 'put away' : 'still up'}`);
    if (shownAt >= 0 && (second !== 2 || skillEarnedStep() !== 0)) problems.push('its steps went wrong: Next or Got it');
    // a second win
    wonTrial();
    await lab.step(2);
    lines.push(`won again: ${heard.length - 1} earned`);
    if (heard.length !== 1) problems.push(`a second win earned it again (${heard.length} earnings)`);
  } finally {
    off();
    REWARD_HOLD.forget = false;
    if (real) table[cls.id] = real; else delete table[cls.id];
    earnedSkills(G.profile).length = 0;
    p.resetLoadout();
  }
  if (!options.canary) return { text: lines.join('\n'), problems };
  const caught = problems.some((pr) => pr.startsWith('a second win earned it again'));
  lines.push(`canary: ${caught ? 'caught' : 'missed'} (the earning forgotten, earned again)`);
  return { text: lines.join('\n'), problems: caught ? [] : ['canary missed: a skill earned twice went unseen'] };
}
