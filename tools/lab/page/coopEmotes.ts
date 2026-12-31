// `lab coop --scenarios emotes`' side on each page (node/coopEmotes.mjs): the village emotes seen by a partner (#993).
// One game's hero plays an emote, and the other game's copy of him must play it, then stop it as he ends it.
import { G } from '../../../src/state';
import { dropEmoteOf, emotePlayingOf, playEmote, stopEmote } from '../../../src/game/emotes';
import type { EmoteId } from '../../../src/data/emotes';
import type { Lab } from './lab';

/** This game's hero plays emote `id` (as the wheel's pick does); whether it began. */
export function coopEmotePlay(_lab: Lab, { id }: { id: EmoteId }): boolean {
  return playEmote(id);
}

/** This game's hero ends his emote (the party told). */
export function coopEmoteStop(): void {
  stopEmote();
}

/** The emote each partner's copy plays on this game ('' for none), and this hero's own. */
export interface EmotesSeen { own: string; partners: string[] }

/** Collect the emotes visible on this client. */
export function coopEmotesSeen(): EmotesSeen {
  return {
    own: emotePlayingOf(G.player) ?? '',
    partners: G.players.filter((p) => !p.local).map((p) => emotePlayingOf(p) ?? ''),
  };
}

/** The partners' copies' emotes dropped at once: the canary's game that never heard of them. */
export function coopEmoteDropCopies(): void {
  for (const p of G.players) if (!p.local) dropEmoteOf(p);
}
