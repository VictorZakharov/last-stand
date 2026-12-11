// PR 1341's preview seed (#1156: Very low brighter than High in the Thornwood, first person). To see it at once, the
// preview opens on a wave in the Thornwood at Very low with god mode on, so a tester only presses V for first person
// and turns to look along the ring; `?quality=high` (or medium, low, auto) sets another level to compare, and the
// pause menu's Graphics does the same by hand. Only on that PR's host, or in a dev build with `?pr1341`; it lives in
// the developer mode, so it is in no production build. Bound by the one line marked "PR 1341" in `index.ts`: to remove
// it, unbind that line and delete this file, as with the `prNNN` seeds in `src/loot`.
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { setQuality } from '../core/quality';
import type { QualitySetting } from '../data/quality';
import type { DevHooks } from './index';

const HOST = 'pr-1341.ls.wellscoped.dev';
const LEVELS: QualitySetting[] = ['auto', 'high', 'medium', 'low', 'verylow'];

/** Whether this page is PR 1341's preview (or a dev build asked to act as it). */
function onPr1341(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1341');
}

/** The level the link asks for (`?quality=high`), Very low when it asks for none. */
function asked(): QualitySetting {
  const q = new URLSearchParams(location.search).get('quality') as QualitySetting | null;
  return q && LEVELS.includes(q) ? q : 'verylow';
}

/** Put the preview at the level asked and start a Thornwood wave once the hero is chosen (a first visit opens on the
 *  hall of heroes: one click there, and the wave begins). `god` is the developer mode's no-damage switch. */
export function startPr1341(hooks: DevHooks, cheats: { god: boolean }): void {
  if (!onPr1341()) return;
  setQuality(asked());
  cheats.god = true;
  const ready = (): boolean => G.mode === 'menu' && !heroSelectOpen();
  let tries = 0;
  let starting = false;
  const wait = window.setInterval(() => {
    if (G.mode === 'run' || ++tries > 1200) { window.clearInterval(wait); return; }
    if (starting || !ready()) return;
    starting = true;
    // (asked again if the hero select opened while the fight warmed: `startWave` does nothing then)
    hooks.whenFightWarm(() => { starting = false; if (ready()) hooks.startWave(1, 'forest', false); });
  }, 250);
}
