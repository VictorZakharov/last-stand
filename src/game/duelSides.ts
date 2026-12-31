// Skills, aim and AI use team membership without importing the duel runner
// (it builds the very heroes whose skills need this check).
import { G } from '../state';
import type { Player } from '../entities/player';
import type { DuelState, Side } from './duel';

/** The side a player fights on, or null when watching or outside a duel. */
export function sideOf(p: Player, d: DuelState | null = G.run?.duel ?? null): Side | null {
  const part = d?.setup.parts.find(([slot]) => slot === p.slot)?.[1];
  return part === 0 || part === 1 ? part : null;
}

/** Stay for the fall, then follow the surviving partner until the next round.
 *  A late defeat keeps the camera there instead of cutting back to our body. */
export const FALL_HOLD = 0.7;
export function practicePartner(): Player | null {
  const me = G.player, d = G.run?.duel;
  if (G.mode !== 'run' || !d?.practice || d.setup.aSide !== 2 || me.alive || me.deadT < FALL_HOLD) return null;
  const mine = sideOf(me, d);
  if (mine === null) return null;
  return G.players.find(p => p !== me && p.inRun && sideOf(p, d) === mine &&
    (p.alive || me.deadT - p.deadT >= FALL_HOLD)) ?? null;
}
