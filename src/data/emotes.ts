// The heroes' emotes (#993): a wave, a cheer, a clap, a dance and a sit on the ground, for roleplay in the village. X
// (or the touch Emotes button) opens the wheel (ui/screens/emotes/), the hero plays the one picked (game/emotes.ts), his
// arms posed over his own pose (entities/models/emotePose.ts), and moving or attacking ends it. In co-op the party sees
// it. Each is shown by its name and a glyph.

/** what an emote is called on the wire and in code */
export type EmoteId = 'wave' | 'cheer' | 'clap' | 'dance' | 'sit';

export interface EmoteDef {
  id: EmoteId;
  /** its button's word */
  name: string;
  /** its button's glyph */
  glyph: string;
  /** how long it plays before he lets it go by himself (s): none plays on until he moves (the dance, the sit) */
  lasts?: number;
}

/** every emote, round the wheel, the first at its top */
export const EMOTES: readonly EmoteDef[] = [
  { id: 'wave', name: 'Wave', glyph: '👋', lasts: 2.6 },
  { id: 'cheer', name: 'Cheer', glyph: '🙌', lasts: 2.4 },
  { id: 'clap', name: 'Clap', glyph: '👏', lasts: 3 },
  { id: 'dance', name: 'Dance', glyph: '💃' },
  { id: 'sit', name: 'Sit', glyph: '🪵' },
];

/** The emote of id `id`, if it is one (an id heard over the link is checked by it). */
export const emoteOf = (id: unknown): EmoteDef | undefined => EMOTES.find((e) => e.id === id);

export const EMOTE = {
  /** the key that opens the wheel (held, let go on the one picked; an unbound one: Z is autopickup's, beside it) */
  key: 'x',
  /** how long his arms take to come into an emote and to go back out of it (s) */
  ease: 0.35,
  /** walking faster than this (m/s) once an emote has played `settle` s ends it: a push left over from a stop doesn't */
  moving: 1.2, settle: 0.5,
};
