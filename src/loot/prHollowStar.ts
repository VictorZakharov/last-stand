// The Hollow Star's preview seed (the mage's black hole, combat/skills/hollowStar.ts). On its PR's preview the mage's
// key 3 is the Hollow Star in every school's bar and with no staff, so it can be tried at once (a new bar's 3 stays
// Maelstrom: the hole's minute of cooldown is no default). Only on that PR's host, or in a dev build with
// `?prHollowStar`. Bound by the lines marked "Hollow Star" in `profile.ts`: to remove it, unbind those, as with
// PR 423's (`pr423Gear.ts`).
import { readCookie, writeCookie } from '../core/cookies';
import { saveKey } from './saveSlots';
import type { HeldStyle, Profile } from '../types';

/** the PR's number, set as it's opened (none yet: only a dev build's `?prHollowStar` seeds it) */
const PR: number = 0;
const CLASS = 'mage', KEY = '3', SKILL = 'hollowStar';
/** every bar the mage keeps: a staff of each school's, and no staff's */
const STYLES: HeldStyle[] = ['arcane', 'fire', 'lightning', 'healing', 'bare'];

/** Whether this page is the PR's preview (or a dev build asked to act as it). */
function onPreview(): boolean {
  if (typeof location === 'undefined') return false;
  if (PR > 0 && location.hostname === `pr-${PR}.ls.wellscoped.dev`) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('prHollowStar');
}

/** Where it's noted that the mage in this save slot was given it, so it's given once. */
const givenKey = (): string => saveKey('last-stand.pr-hollow-star.mage');

function wasGiven(): boolean {
  try { return localStorage.getItem(givenKey()) !== null; } catch { return true; }
}

function noteGiven(): void {
  try { localStorage.setItem(givenKey(), '1'); } catch { /* storage unavailable */ }
}

/** The mage's key 3 bound to the Hollow Star in each of his bars, the rest of each as saved. Once a save slot; never
 *  changes the profile itself, so it says false (nothing to save). */
export function seedPrHollowStar(p: Profile, _isNew: boolean): boolean {
  if (!onPreview() || p.classId !== CLASS || wasGiven()) return false;
  for (const style of STYLES) {
    const name = saveKey(`last-stand-loadout-${CLASS}-${style}`);
    let saved: Record<string, string | null> = {};
    try { saved = JSON.parse(readCookie(name) ?? '{}') as Record<string, string | null>; } catch { /* corrupt: begin afresh */ }
    saved[KEY] = SKILL;
    writeCookie(name, JSON.stringify(saved));
  }
  noteGiven();
  return false;
}
