// PR 1859's quest seed (Odo's attic, #1396). On that PR's preview wave 5 stands reached in the crypt, so Odo asks at
// once, and each hero's quest starts fresh the first time he's loaded there. Only on that PR's host, or in a dev build
// with `?pr1859Quest`. Bound by the lines marked "PR 1859" in `profile.ts`: to remove it, unbind those.
//
// `?pr1859Quest=reset` starts it again on every load, `?pr1859Quest=<step>` (1 to 5, `ATTIC` in game/atticQuest.ts)
// puts it at that step.
import { saveKey } from './saveSlots';
import type { Profile } from '../types';

const HOST = 'pr-1859.ls.wellscoped.dev';
/** the wave that has Odo ask (`ATTIC_WAVE`, data/quests/attic.ts: its own here, so the profile needs none of the game) */
const WAVE = 5;

const asked = (): string | null => new URLSearchParams(location.search).get('pr1859Quest');

function onPr1859(): boolean {
  if (typeof location === 'undefined') return false;
  return location.hostname === HOST || (import.meta.env.DEV && asked() !== null);
}

/** Whether this hero's quest was begun afresh here before; noted as it's asked. */
function startedHere(classId: string): boolean {
  const key = saveKey(`last-stand.pr1859-quest.${classId}`);
  try {
    if (localStorage.getItem(key) !== null) return true;
    localStorage.setItem(key, '1');
    return false;
  } catch {
    return true;
  }
}

/** Seed a profile's quest for PR 1859's preview: true when it changed anything. */
export function seedPr1859Quest(p: Profile): boolean {
  if (!onPr1859()) return false;
  const before = `${p.questAttic ?? 0} ${p.records.bestReached.crypt ?? 0}`;
  p.records.bestReached.crypt = Math.max(p.records.bestReached.crypt ?? 0, WAVE);
  const stage = asked();
  if (stage === 'reset' || !startedHere(p.classId)) p.questAttic = 0;
  if (stage && /^[1-5]$/.test(stage)) p.questAttic = +stage;
  return before !== `${p.questAttic ?? 0} ${p.records.bestReached.crypt}`;
}
