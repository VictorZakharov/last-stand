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
import { loadProfile, peekProfile, saveProfile } from '../../../src/loot/profile';
import { saveSlot } from '../../../src/loot/saveSlots';
import { discover, discovered } from '../../../src/game/discovered';
import { loadLoadout, saveLoadout } from '../../../src/loot/loadout';
import { trialsAvailable, trialsOf, wonTrial } from '../../../src/game/trialsQuest';
import { REWARD_HOLD, type Earned } from '../../../src/game/trialReward';
import { on } from '../../../src/events';
import { nextSkillEarned, skillEarnedStep } from '../../../src/ui/screens/skillEarned/skillEarned';
import { closeTrials, openTrials } from '../../../src/ui/screens/trials/trials';
import { artPicture } from '../../../src/ui/skillArt';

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
    return `${id}: ${impl} ` +
      `${def ? `wired (${def.name}, key ${def.key})` : 'missing (not among its skills in this tree)'}`;
  });
}

/** A previously visited preview with a completed Trial and a locked reward, plus the
 * other heroes, whose records must show up before playing them. */
function checkPreview(lines: string[], problems: string[]): void {
  const url = location.href, original = G.profile, id = original.classId;
  const scenes = ['key', 'ruins', 'chamber'] as const;
  try {
    history.replaceState(null, '', '?pr1286Skills&skills=locked');
    const prior = loadProfile(id);
    if (earnedSkills(prior).includes(TRIAL_REWARDS[id])) problems.push('preview lock did not remove the reward');
    if (id === 'ranger') {
      const { cls, gear } = G.player;
      const bar = { ...G.player.loadout, '3': 'snarebloom' };
      saveLoadout(cls, gear, bar);
      history.replaceState(null, '', '?pr1492Seeker');
      G.profile = loadProfile(id);
      const impl = TRIAL_REWARDS.ranger;
      if (G.player.locked(impl) || loadLoadout(cls, gear)['3'] !== impl)
        problems.push('Seeker preview left the skill locked or off key 3');
      saveLoadout(cls, gear, { ...bar, '2': impl });
      const again = loadProfile(id), saved = loadLoadout(cls, gear);
      if (earnedSkills(again).filter(s => s === impl).length !== 1 || saved['2'] !== impl || saved['3'] !== bar['3'])
        problems.push('Seeker preview changed the rebound skill or duplicated it on reload');
      lines.push(`Seeker preview: key 3 on grant, key 2 on reload holds ${saved['2']}`);
    }
    Object.assign(prior, {
      questTrials: { started: true, key: true, open: true, found: true, woke: true, touched: true, done: true },
      questHollis: { started: true, collected: [], done: true },
      talk: { scholar: { visits: 3, heard: ['trials'] } },
    });
    saveProfile(prior);
    for (const scene of scenes) discover(scene);
    // An ordinary preview visit after a lock test must restore the spellbook without an unlock link.
    history.replaceState(null, '', '?pr1286Skills');
    G.profile = loadProfile(id);
    if (G.player.locked(TRIAL_REWARDS[id]) || !G.player.known.has(TRIAL_REWARDS[id]))
      problems.push('ordinary preview load left the Trial skill out of the spellbook');
    for (const [hero, skill] of Object.entries(TRIAL_REWARDS)) {
      const saved = peekProfile(hero, saveSlot());
      if (!saved || earnedSkills(saved).filter((impl) => impl === skill).length !== 1)
        problems.push(`ordinary preview should grant exactly one ${skill} to ${hero}`);
    }
    history.replaceState(null, '', '?pr1286Skills&pr1130Trials&skills=all&quest=reset');
    G.profile = loadProfile(id);
    const quest = trialsOf();
    if (!trialsAvailable() || quest.started || quest.done || quest.key || quest.open || quest.woke
      || 'questHollis' in G.profile || G.profile.talk?.scholar || scenes.some(discovered))
      problems.push('preview reset left progress behind or Hollis unavailable');
    for (const [hero, skill] of Object.entries(TRIAL_REWARDS)) {
      const saved = peekProfile(hero, saveSlot());
      if (!saved || !earnedSkills(saved).includes(skill)) problems.push(`preview did not give ${skill} to ${hero}`);
    }
    openTrials(id);
    const skills = document.querySelectorAll('#trials .tr-skill.won').length;
    const wins = document.querySelectorAll('#trials .tr-result.won').length;
    lines.push(`preview reset: ${skills} skills earned, ${wins} trials complete`);
    if (skills !== Object.keys(TRIAL_REWARDS).length || wins) problems.push('preview roster did not reset');
    quest.started = quest.key = true;
    saveProfile(G.profile);
    G.profile = loadProfile(id);
    if (!trialsOf().started) problems.push('preview reset progress twice on one page');
    const other = Object.keys(TRIAL_REWARDS).find(hero => hero !== id)!;
    G.profile = loadProfile(other);
    const inherited = trialsOf();
    if (!inherited.started || !inherited.key || inherited.open || inherited.done)
      problems.push('switching heroes after the reset lost the key or restored old quest progress');
    lines.push(`preview switch from ${id} to ${other}: key ${!!inherited.key}, open ${!!inherited.open}`);
  } finally {
    closeTrials();
    G.profile = original;
    history.replaceState(null, '', url);
  }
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
  const standIn = own ?? cls.skills.filter(s => s.key === key).pop();
  const other = cls.skills.find(s => s.key !== key && s.key !== 'q' && p.usable(s));
  if (!standIn || !other)
    return { text: lines.join('\n'), problems: [`${cls.id}: no skill on key ${key} to stand in`] };
  const heard: Earned[] = [];
  const off = on('skillEarned', (got) => heard.push(got));
  table[cls.id] = standIn.impl;
  REWARD_HOLD.forget = options.canary;
  function checkRoster(won: boolean): void {
    openTrials(cls.id);
    const rows = document.querySelectorAll('#trials .tr-row');
    for (const entry of rows) {
      const art = entry.querySelector<HTMLElement>('.tr-icon')?.dataset.art;
      if (!art || !artPicture(art)?.naturalWidth)
        problems.push(`missing skill icon for ${entry.querySelector('.tr-class')?.textContent}`);
    }
    const row = document.querySelector('#trials .tr-row.current');
    const result = row?.querySelector('.tr-result')?.textContent;
    const skill = row?.querySelector('.tr-skill')?.textContent;
    lines.push(`Waking Stone: ${rows.length} heroes, ${cls.name} ${result}, ${skill}`);
    if (rows.length !== Object.keys(table).length || row?.querySelector('.tr-class')?.textContent !== cls.name
      || result !== (won ? 'Complete' : 'Incomplete') || skill !== standIn!.name + (won ? ' · Earned' : ' · Locked'))
      problems.push(`wrong Waking Stone record for ${cls.id} (win ${won}): ${result}, ${skill}`);
    closeTrials();
  }
  try {
    earnedSkills(G.profile).length = 0;
    p.resetLoadout();
    checkRoster(false);
    // locked: out of the book, off its key, unbindable
    const inBook = [...p.known.values()].some((k) => k.def.impl === standIn.impl && !p.locked(k.def.impl));
    const onKey = p.skillAt(key)?.def.impl ?? null;
    p.bind(key, standIn.impl);
    const bound = p.skillAt(key)?.def.impl === standIn.impl;
    lines.push(
      `${cls.id}, ${standIn.impl} on ${key}: before a win in his book ${inBook}, on ${key} ` +
        `${onKey ?? 'nothing'}, a binding took it ${bound}`
    );
    if (inBook || onKey === standIn.impl || bound)
      problems.push(`before a win ${standIn.impl} was his (book ${inBook}, key ${onKey}, bound ${bound})`);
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
    lines.push(
      `won: earned ${got?.def.impl ?? 'nothing'} on ${got?.key ?? '-'}, displacing ` +
      `${got?.displaced?.impl ?? 'nothing'}; ` +
        `on ${key} now ${nowOn}, saved loadout ${cookie}, saved profile ${JSON.stringify(saved.trialSkills ?? [])}, ` +
        `${other.impl} still his ${displacedKept}`
    );
    if (got?.def.impl !== standIn.impl)
      problems.push(`the win earned ${got?.def.impl ?? 'nothing'}, not ${standIn.impl}`);
    if (got && got.displaced?.impl !== other.impl)
      problems.push(`the earning said it displaced ${got.displaced?.impl}, not ${other.impl}`);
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
    if (shownAt >= 0 && (second !== 2 || skillEarnedStep() !== 0))
      problems.push('its steps went wrong: Next or Got it');
    checkRoster(true);
    // a second win
    wonTrial();
    await lab.step(2);
    lines.push(`won again: ${heard.length - 1} earned`);
    if (heard.length !== 1) problems.push(`a second win earned it again (${heard.length} earnings)`);
    if (real === 'crimsonFlight' && !options.canary) {
      // An older save bound Moonleap to a custom key and had already claimed the reward.
      Object.assign(G.profile, { trialSkills: ['moonleap'] });
      saveProfile(G.profile);
      saveLoadout(cls, p.gear, { ...p.loadout, '2': 'moonleap' });
      const old = peekProfile(cls.id, saveSlot())!;
      const restored = loadProfile(cls.id);
      const custom = loadLoadout(cls, p.gear)['2'];
      lines.push(`former Moonleap save: ${earnedSkills(restored)} on custom key 2: ${custom}`);
      if (
        !earnedSkills(old).includes(real) ||
        earnedSkills(restored).join() !== real ||
        custom !== real ||
        p.known.has('moonleap')
      )
        problems.push('the retired skill or its binding did not migrate');
    }
    if (!options.canary) checkPreview(lines, problems);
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
