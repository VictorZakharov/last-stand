// PR 1130's test progress (the Trials, part 1). On that PR's preview every hero has reached wave 15 in the Crypt,
// so Brother Hollis offers his quest under the ruins at once (`trialsAvailable` in game/trialsQuest.ts), and the
// crack behind the hall of heroes lets every hero straight down into the Stone Chamber, quest taken up or not
// (`pr1130WayOpen`); from Kenneth's asks: seed the preview so the quest can be tried without playing to wave 15
// first (3 Dec), and so the chamber can be gone down to without its quest (4 Dec). The quest stays to be taken up
// from Hollis and played from its start.
// Only on that PR's host, or in a dev build with `?pr1130Trials`. Bound by the lines marked "PR 1130" in
// `profile.ts`: to remove it, unbind those, as with PR 423's (`pr423Gear.ts`).
import { TRIALS_WAVE } from '../data/trials';
import { saveKey } from './saveSlots';
import type { Profile } from '../types';

/** part 1's preview, and part 2's (PR 1286: the fight in the chamber), seeded alike */
const HOSTS = ['pr-1130.ls.wellscoped.dev', 'pr-1286.ls.wellscoped.dev'];
/** the battleground the wave is counted reached in */
const BIOME = 'crypt';

/** Whether this page is PR 1130's preview (or a dev build asked to act as it). */
function onPr1130(): boolean {
  if (typeof location === 'undefined') return false;
  if (HOSTS.includes(location.hostname)) return true;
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

/** Whether the crack lets him down with the quest not taken up: PR 1130's preview alone. */
export function pr1130WayOpen(): boolean {
  return onPr1130();
}

/** the ruins' states a preview may ask for (PR 1286, round 20: the ruins dormant till the key turns): `?ruins=dormant`
 *  (the quest not begun), `?ruins=key` (begun, the key in hand, the door shut: its cutscene to try), `?ruins=open`
 *  (the door open, the chamber below asleep: its waking to try on the way down), `?ruins=awake` (round 21) */
const RUINS_STATES = ['dormant', 'key', 'open', 'awake'] as const;

/** The ruins' state the page asks this hero's be put in (once a page), on PR 1286's preview or a dev build alone. */
export function pr1286RuinsAsked(): (typeof RUINS_STATES)[number] | null {
  if (!onPr1130() && !(import.meta.env.DEV && typeof location !== 'undefined')) return null;
  const asked = new URLSearchParams(location.search).get('ruins');
  return RUINS_STATES.find((state) => state === asked) ?? null;
}

/** Give a profile wave 15 reached and banked in the Crypt: a new one always (it isn't stored yet), a stored one
 *  once. True when it did. */
export function seedPr1130Trials(p: Profile, isNew: boolean): boolean {
  if (!onPr1130()) return false;
  if (!isNew && wasGiven(p.classId)) return false;
  const rec = p.records;
  rec.bestWave = Math.max(rec.bestWave, TRIALS_WAVE);
  rec.bestReached[BIOME] = Math.max(rec.bestReached[BIOME] ?? 0, TRIALS_WAVE);
  rec.bestBanked[BIOME] = Math.max(rec.bestBanked[BIOME] ?? 0, TRIALS_WAVE);
  noteGiven(p.classId);
  return true;
}
