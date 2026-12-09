// PR 1322's test loadout (the warrior's Reaver's Return). On that PR's preview the warrior has it on key 3 from the
// start, so it can be thrown at once (Kenneth: "Seed ability so I can test it"). Given once for each weapon style and
// save slot, so a key changed by the tester stays changed. Only on that PR's host, or in a dev build with
// `?pr1322Loadout`. Bound by the lines marked "PR 1322" in `loadout.ts`: to remove it, unbind those; once the PR is
// merged this code is dormant everywhere.
import { saveKey } from './saveSlots';
import type { Loadout } from './loadoutFit';
import type { HeldStyle } from '../types';

const HOST = 'pr-1322.ls.wellscoped.dev';

/** Whether this page is PR 1322's preview (or a dev build asked to act as it). */
export function onPr1322(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1322Loadout');
}

/** Put Reaver's Return on the warrior's key 3, once. True when it did. */
export function seedPr1322Loadout(classId: string, style: HeldStyle | null, loadout: Loadout, slot?: number): boolean {
  if (classId !== 'warrior' || style === 'bare' || !onPr1322()) return false;
  const given = saveKey(`last-stand.pr1322-loadout.${style}`, slot);
  try {
    if (localStorage.getItem(given) !== null) return false;
    localStorage.setItem(given, '1');
  } catch {
    return false;
  }
  loadout['3'] = 'reaversReturn';
  return true;
}
