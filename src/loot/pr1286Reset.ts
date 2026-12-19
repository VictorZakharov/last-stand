// PR 1286's reset link (from Kenneth, round 25: one link to try Hollis's talk and the ruins' discovery from the
// start again). `?quest=reset` on that PR's preview, or a dev build, puts each hero it loads back where he stood
// before Brother Hollis: his pages' hunt not begun (`questHollis`), nothing of Hollis's talk heard (`talk.scholar`),
// and the ruins and the chamber undiscovered for every hero (`last-stand.discovered`, by `game/trialsQuest.ts`'s
// PR 1286 lines, which forget it once a page). Clear the Trial win and the key too, independently of skill
// ownership. Once a page for each hero, so the hunt can be played on from there till the next reload.
// Bound by the lines marked "PR 1286's reset" in `profile.ts` and `game/trialsQuest.ts`: to remove, unbind those.
import { saveKey, saveSlot } from './saveSlots';
import { TRIALS_WAVE } from '../data/sunkenTrials';
import type { Profile } from '../types';

/** PR 1286's preview */
const HOST = 'pr-1286.ls.wellscoped.dev';
/** the talk's speaker id Hollis's memory is kept under (data/talk.ts's `SPEAKERS`) */
const HOLLIS = 'scholar';

/** the heroes reset this page, by their kept profile's key */
const resetThisPage = new Set<string>();
let resetSlot: number | undefined;
const hostAllowed = typeof location !== 'undefined' && (location.hostname === HOST || import.meta.env.DEV);
let cachedSearch = '';
let cachedQuestReset = false;

/** Whether the page asks for the reset: `?quest=reset` on PR 1286's preview or in a dev build. */
export function pr1286ResetAsked(): boolean {
  if (!hostAllowed) return false;
  if (location.search !== cachedSearch) {
    cachedSearch = location.search;
    cachedQuestReset = new URLSearchParams(cachedSearch).get('quest') === 'reset';
  }
  if (!cachedQuestReset) return false;
  resetSlot ??= saveSlot();
  return resetSlot === saveSlot();
}

/** A hero's Hollis put back to before his hunt, once a page. True when it was. */
export function resetPr1286Quest(p: Profile): boolean {
  if (!pr1286ResetAsked()) return false;
  const key = saveKey(`last-stand.profile.${p.classId}`);
  if (resetThisPage.has(key)) return false;
  resetThisPage.add(key);
  delete (p as { questHollis?: unknown }).questHollis;
  delete (p as { questTrials?: unknown }).questTrials;
  p.records.bestReached.crypt = Math.max(p.records.bestReached.crypt ?? 0, TRIALS_WAVE);
  if (p.talk) delete p.talk[HOLLIS];
  return true;
}
