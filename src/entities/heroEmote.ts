// What a hero's emote lays over his pose (#993; game/emotes.ts), asked by the player's pose (entities/player.ts) as
// the hook his model calls over its own arms (`AnimState.over`). A module that imports nothing at run time, so the
// player needn't bring the emotes' code in: their module sets its own as it loads.
import type { Player } from './player';

export const heroEmote: {
  /** The hook hero `p`'s model calls over its arms this frame (`dt` the time it's posed for): `under` (the map held
   *  through his eyes, which comes first), else his emote's if he plays one, else none. */
  over(p: Player, dt: number, under: (() => void) | undefined): (() => void) | undefined;
} = { over: (_p, _dt, under) => under };
