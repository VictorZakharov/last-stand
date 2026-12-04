// PR 1130's test progress (the Trials, part 1). On that PR's preview every hero has reached wave 15 in the Crypt,
// so Brother Hollis offers his quest under the ruins at once (`trialsAvailable` in game/trialsQuest.ts), and the
// ranger has it taken up already, so the crack behind the hall of heroes lets him straight down into the Stone
// Chamber; from Kenneth's ask (3 Dec): seed the preview so the quest can be tried without playing to wave 15 first.
// Only on that PR's host, or in a dev build with `?pr1130Trials`. Bound by the lines marked "PR 1130" in
// `profile.ts`: to remove it, unbind those, as with PR 423's (`pr423Gear.ts`).
import { TRIALS_WAVE } from '../data/trials';
import { saveKey } from './saveSlots';
import type { Profile } from '../types';

const HOST = 'pr-1130.ls.wellscoped.dev';
/** the battleground the wave is counted reached in */
const BIOME = 'crypt';
/** the class whose hero has the quest taken up already (the others take it up from Hollis) */
const STARTED = 'ranger';

/** Whether this page is PR 1130's preview (or a dev build asked to act as it). */
function onPr1130(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1130Trials');
}

/** Where it's noted that this class's hero in this save slot was given the progress, so it is given once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1130-trials.${classId}`);

function wasGiven(classId: string): boolean {
  try {
    return localStorage.getItem(givenKey(classId)) !== null;
  } catch {
    return true;
  }
}

function noteGiven(classId: string): void {
  try {
    localStorage.setItem(givenKey(classId), '1');
  } catch { /* storage unavailable */ }
}

/** Give a profile wave 15 reached and banked in the Crypt (and the ranger the quest taken up): a new one always (it
 *  isn't stored yet), a stored one once. True when it did. */
export function seedPr1130Trials(p: Profile, isNew: boolean): boolean {
  if (!onPr1130()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  const rec = p.records;
  rec.bestWave = Math.max(rec.bestWave, TRIALS_WAVE);
  rec.bestReached[BIOME] = Math.max(rec.bestReached[BIOME] ?? 0, TRIALS_WAVE);
  rec.bestBanked[BIOME] = Math.max(rec.bestBanked[BIOME] ?? 0, TRIALS_WAVE);
  if (p.classId === STARTED) {
    const kept = p as { questTrials?: { started: boolean; found: boolean; done: boolean } };
    kept.questTrials ??= { started: true, found: false, done: false };
  }
  noteGiven(p.classId);
  return true;
}
