// Reaver's Return's preview seed (the warrior's thrown blade, combat/skills/reaversReturn.ts). On its PR's preview the
// warrior's key 3 is Reaver's Return in every bar that holds a weapon, so it can be tried at once (a new bar's 3 stays
// Power Strike: the throw's minute of cooldown is no default). Only on that PR's host, or in a dev build with
// `?prReaversReturn`. Bound by the lines marked "Reaver's Return" in `profile.ts`: to remove it, unbind those, as with
// the Hollow Star's (`prHollowStar.ts`).
import { readCookie, writeCookie } from '../core/cookies';
import { saveKey } from './saveSlots';
import type { HeldStyle, Profile } from '../types';

/** the PR whose preview seeds it (0 until it has one: then only a dev build's `?prReaversReturn`) */
const PR: number = 0;
const CLASS = 'warrior', KEY = '3', SKILL = 'reaversReturn';
/** every bar the warrior keeps with a weapon in his main hand (bare fists throw nothing) */
const STYLES: HeldStyle[] = ['shield', 'twoHanded', 'dual', 'oneHanded'];

/** Whether this page is the PR's preview (or a dev build asked to act as it). */
function onPreview(): boolean {
  if (typeof location === 'undefined') return false;
  if (PR > 0 && location.hostname === `pr-${PR}.ls.wellscoped.dev`) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('prReaversReturn');
}

/** Where it's noted that the warrior in this save slot was given it, so it's given once. */
const givenKey = (): string => saveKey('last-stand.pr-reavers-return.warrior');

function wasGiven(): boolean {
  try { return localStorage.getItem(givenKey()) !== null; } catch { return true; }
}

function noteGiven(): void {
  try { localStorage.setItem(givenKey(), '1'); } catch { /* storage unavailable */ }
}

/** The warrior's key 3 bound to Reaver's Return in each of his armed bars, the rest of each as saved. Once a save
 *  slot; never changes the profile itself, so it says false (nothing to save). */
export function seedPrReaversReturn(p: Profile, _isNew: boolean): boolean {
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
