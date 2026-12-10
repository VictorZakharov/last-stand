// PR 1286's test skills (the Trials, part 2), from Victor's reviews of #1307 and #1322 ("Because this is a trials
// skill, lets keep it on trials PR. Seed test data with skills unlocked."): on that PR's preview every hero has his
// class's Trial skill (data/trialRewards.ts: Hollow Star, Moonleap, Reaver's Return) already earned, once, so each
// can be tried at once without winning the Trial first; everywhere else they stay locked till it's won
// (loot/earnedSkills.ts). The earning stays testable: `?skills=locked` forgets it on every load that asks (the
// skill out of his book and off his keys again), and `?go=win` (game/pr1286Go.ts) forgets it and wins the Trial.
// Only on that PR's host, or in a dev build with `?pr1286Skills`. Bound by the lines marked "PR 1286's test skills"
// in `profile.ts`: to remove it, unbind those, as with PR 423's (`pr423Gear.ts`).
import { TRIAL_REWARDS } from '../data/trialRewards';
import { earnedSkills } from './earnedSkills';
import { saveKey } from './saveSlots';
import type { Profile } from '../types';

/** the Trials' part 2 preview */
const HOST = 'pr-1286.ls.wellscoped.dev';

/** The page's address's options (none outside a browser). */
function asked(): URLSearchParams | null {
  return typeof location === 'undefined' ? null : new URLSearchParams(location.search);
}

/** Whether this page is PR 1286's preview (or a dev build asked to act as it). */
function onPr1286(): boolean {
  const options = asked();
  if (!options) return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && options.has('pr1286Skills');
}

/** Where it's noted that this class's hero in this save slot was given his skill, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1286-skills.${classId}`);

/** Whether this class's hero in this slot was given his skill already. */
function wasGiven(classId: string): boolean {
  try {
    return localStorage.getItem(givenKey(classId)) !== null;
  } catch {
    return true;
  }
}

/** Notes this class's hero in this slot as given his skill. */
function noteGiven(classId: string): void {
  try {
    localStorage.setItem(givenKey(classId), '1');
  } catch { /* storage unavailable */ }
}

/** Gives a profile its class's Trial skill as earned, once (a new one always: it isn't stored yet), or forgets it
 *  where the page asks `?skills=locked`. True when it changed the profile. */
export function seedPr1286Skills(p: Profile, isNew: boolean): boolean {
  if (!onPr1286()) return false;
  const impl = TRIAL_REWARDS[p.classId];
  if (!impl) return false;
  const earned = earnedSkills(p);
  if (asked()?.get('skills') === 'locked') {
    noteGiven(p.classId);
    if (!earned.includes(impl)) return false;
    earned.splice(earned.indexOf(impl), 1);
    return true;
  }
  if (!isNew && wasGiven(p.classId)) return false;
  noteGiven(p.classId);
  if (earned.includes(impl)) return false;
  earned.push(impl);
  return true;
}
