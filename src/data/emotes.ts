// The heroes' emotes (#993): a wave, a cheer, a clap, a dance and a sit on the ground, for roleplay in the village. X
// (or the touch Emotes button) opens the wheel (ui/screens/emotes/), the hero plays the one picked (game/emotes.ts), his
// arms posed over his own pose (entities/models/emotePose.ts), and moving or attacking ends it. In co-op the party sees
// it. Each is shown by its name and a figure in its pose (ui/screens/emotes/emoteIcons.ts).

/** what an emote is called on the wire and in code */
type WheelId = 'wave' | 'cheer' | 'clap' | 'dance' | 'sit';
type ChessId = 'think' | 'nod' | 'shake';
export type EmoteId = WheelId | ChessId;

export interface EmoteDef<Id extends EmoteId = EmoteId> {
  id: Id;
  /** its slice's word */
  name: string;
  /** how long it plays before he lets it go by himself (s): none plays on until he moves (the dance, the sit) */
  lasts?: number;
}

/** every emote, in the wheel's order (the first at the top, then clockwise: its number key is its place) */
export const EMOTES: readonly EmoteDef<WheelId>[] = [
  { id: 'wave', name: 'Wave', lasts: 2.6 },
  { id: 'cheer', name: 'Cheer', lasts: 2.4 },
  { id: 'clap', name: 'Clap', lasts: 3 },
  { id: 'dance', name: 'Dance' },
  { id: 'sit', name: 'Sit' },
];

/** Extra reactions at the board. Keep the village wheel's slices and number keys unchanged. */
export const CHESS_REACTIONS: readonly EmoteDef<ChessId>[] = [
  { id: 'think', name: 'Think', lasts: 3.4 },
  { id: 'nod', name: 'Nod', lasts: 2.35 },
  { id: 'shake', name: 'Shake head', lasts: 2.6 },
];

/** The emote of id `id`, if it is one (an id heard over the link is checked by it). */
export const emoteOf = (id: unknown): EmoteDef | undefined =>
  EMOTES.find(e => e.id === id) ?? CHESS_REACTIONS.find(e => e.id === id);

export const EMOTE = {
  /** the key that opens the wheel while it is held (an unbound one: Z is autopickup's, beside it) */
  key: 'x',
  /** Releasing sooner leaves either picker open for a click. */
  tapMs: 220,
  /** how long his arms take to come into an emote and to go back out of it (s) */
  ease: 0.35,
  /** walking faster than this (m/s) once an emote has played `settle` s ends it: a push left over from a stop doesn't */
  moving: 1.2, settle: 0.5,
};
