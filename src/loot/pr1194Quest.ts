// PR 1194's quest seed (Hollis's hand-in marker, #1186). On that PR's preview the hunt is ready to replay:
// wave 10 stands reached in the crypt, so Hollis offers the quest past its gate, and the hero's hunt starts fresh.
// Only on that PR's host, or in a dev build with `?pr1194Quest`. Bound by the lines marked "PR 1194" in `profile.ts`:
// to remove it, unbind those, as with PR 423's (`pr423Gear.ts`).
//
// `?pr1194Quest=<stage>` replays to a point (every load while asked, so the quest can be redone again and again):
// `ready` (the default) is the replayable start above; `found` takes the hunt up with all ten pages home, so the
// hand-in marker stands at once; `reset` clears the hunt back to unstarted (keeping the wave-10 record).
import { PARCHMENTS } from '../data/quests/hollis';
import { saveKey } from './saveSlots';
import type { Profile } from '../types';
import type { HollisQuestState } from '../game/hollisQuest';

const HOST = 'pr-1194.ls.wellscoped.dev';

/** Whether this page is PR 1194's preview (or a dev build asked to act as it). */
function onPr1194(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1194Quest');
}

/** Where it's noted that a class's hero in this save slot was made ready, so `ready` runs once. */
const givenKey = (classId: string): string => saveKey(`last-stand.pr1194-quest.${classId}`);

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

/** This hero's hunt as kept (never undefined, as `questOf` in `game/hollisQuest.ts` keeps it). */
function questOf(p: Profile): HollisQuestState {
  const kept = p as unknown as { questHollis?: HollisQuestState };
  const q = kept.questHollis;
  if (q && Array.isArray(q.collected)) return q;
  const nq: HollisQuestState = { started: false, collected: [], done: false };
  kept.questHollis = nq;
  return nq;
}

/** Seed a profile's hunt for PR 1194's preview: true when it changed anything. */
export function seedPr1194Quest(p: Profile, isNew: boolean): boolean {
  if (!onPr1194()) return false;
  const stage = new URLSearchParams(location.search).get('pr1194Quest') ?? 'ready';
  const q = questOf(p);
  let changed = false;
  if ((p.records.bestReached.crypt ?? 0) < 10) {
    p.records.bestReached.crypt = 10;
    changed = true;
  }
  if (stage === 'found' || stage === 'reset') {
    const started = stage === 'found';
    const collected = started ? PARCHMENTS.map((s) => s.id) : [];
    if (q.started !== started || q.done || q.collected.length !== collected.length) {
      q.started = started;
      q.collected = collected;
      q.done = false;
      changed = true;
    }
    return changed;
  }
  if (!isNew && wasGiven(p.classId)) return changed;
  noteGiven(p.classId);
  return changed;
}
