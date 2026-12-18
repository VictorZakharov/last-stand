// What a hero's emote lays over his pose (#993; game/emotes.ts), asked by the player's pose (entities/player.ts) as
// the hook his model calls over its own arms (`AnimState.over`). A module that imports nothing at run time, so the
// player needn't bring the emotes' code in: their module sets its own as it loads.
import type { Player } from './player';
import type { AnimState, Model } from '../types';

// While a voice is playing the face and beard use private, moving geometry. Return
// both to their original meshes before replacing a look or disposing the model.
export const speakingHeroes = new WeakMap<Model, () => void>();

export const heroEmote: {
  /** The hook hero `p`'s model calls over its arms this frame (`dt` the time it's posed for): `under` (the map held
   *  through his eyes, which comes first), else his emote's if he plays one, else none. */
  over(p: Player, dt: number, under: AnimState['over']): AnimState['over'];
  /** How much of the equipped item's light remains as the hero puts it away. */
  gearLight(p: Player, hand?: boolean): number;
  /** End a seated gesture and keep the seat until the hands are free to stand. */
  gathering(p: Player): boolean;
} = { over: (_p, _dt, under) => under, gearLight: () => 1, gathering: () => false };
