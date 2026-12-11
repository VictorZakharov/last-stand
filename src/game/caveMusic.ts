// The Trials' music (data/music.ts's `CAVE`): the stone chamber's track while the hero is in it, the Deep's through
// the fight there, both kept decoded while he's below (the chamber or the Deep) and let go once he's back up, so
// neither is fetched before his first way down (nor precached: scripts/pwa.ts).
import { G } from '../state';
import { CAVE, FADES } from '../data/music';
import type { MusicWanted } from '../core/music';
import { TRIAL } from './trialState';
import { chamberWakeMusic, chamberWakeReady } from './chamberWake';

/** how the chamber's track fades (s): in short on every way down (round 23, Kenneth: the cave's music heard as he
 *  comes down, by the stair, a door already open or `?go=cave`; the lobby's 3 s read as none for its first second) */
export const CAVE_FADE = { in: 1, out: 1.2 };

/** the rooms below the village where the cave's music plays */
const BELOW = ['trials', 'trialsDeep'];

/** The music the cave wants now, or null where the hero isn't below (the village's or a run's music then). */
export function caveMusic(): MusicWanted | null {
  const room = G.arena?.room ?? null;
  if (G.mode !== 'menu' || room === null || !BELOW.includes(room)) return null;
  // (the chamber's waking plays its own song; kept decoded below while the chamber sleeps, game/chamberWake.ts)
  const waking = chamberWakeMusic();
  if (waking) return waking;
  const ready = [CAVE.chamber, CAVE.deep, ...chamberWakeReady()];
  // (the Deep's fight music once the fight is on, never as he's put down or the Deep is loaded: round 19)
  // (and through the intro before it: game/trialIntro.ts)
  if (room === 'trialsDeep' && (TRIAL.on || TRIAL.intro)) return { track: CAVE.deep, fade: FADES.battle, ready };
  return { track: CAVE.chamber, fade: CAVE_FADE, ready };
}
