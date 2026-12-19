// The game's music (src/audio/music/, each made from its piece by tools/music): where each track loops, and how the
// music fades where it plays. Which track plays where is each biome's (`BiomeDef.music`): one in its lobby and
// between its runs' waves, and one through each wave's fight.

export type TrackId = 'quiet-beginnings' | 'shadowed-dusk' | 'sunlit-battle' | 'crypt-motif' | 'merchants-cozy-satchel'
  | 'candlelit-homestead' | 'candlelit-library' | 'the-inns-best-dance'
  | 'cave-shaft-of-light' | 'cave-iron-crown-siege' | 'ruins-awakening' | 'chamber-awakening' | 'ruins-waiting' | 'gift-from-above';

/** How the music changes at the door of a house with music of its own (`House.music`): the track going
 *  out fades to silence first, and only then the other comes in, the two never heard at once (from the owner: "if
 *  both are playing at the same time (overlap), it doesn't sound good"). The village's is paused where it was, kept
 *  decoded inside, and comes back from that spot. */
export const DOOR: Fade = { in: 1, out: 0.8 };

/** Played to the picture clock by filmTrack, outside the looping background playlist. */
export const FILM_CUES = ['golden-medallion', 'hollis-voice'] as const;

export interface TrackDef {
  /** where it loops (s): from just past the crossfade into the loop to as far past where the music comes back
   *  (`npm run music -- make` says both), so both sides of the seam are the same samples of the piece, whatever
   *  delay a browser's decoder leaves at the file's start (up to half a second) */
  loop: [number, number];
  /** played once from its top, never looped (a cutscene's: an empty loop marks its end), and from its top again each
   *  time it's cued (`cueMusic`) */
  once?: true;
  /** its level against the others' (1 by default: the composers' pieces are mastered alike, `npm run music -- levels`) */
  gain?: number;
}

export const TRACKS: Record<TrackId, TrackDef> = {
  'candlelit-homestead': { loop: [2.606077, 176.555465], gain: 0.56 },
  'candlelit-library': { loop: [3.206077, 174.345850], gain: 0.62 },
  // The flute comes forward over the plucked strings. Keep the shop about 3 dB under the village mix.
  'merchants-cozy-satchel': { loop: [4.301088, 172.300363], gain: 0.7 },
  // (one 70 s period of the piece, from its first beat to where its start comes back: it played it again)
  'quiet-beginnings': { loop: [3.315601, 73.317959] },
  // (an intro, then a section of 104 beats that came back twice: the intro once, the section looped)
  'shadowed-dusk': { loop: [28.311882, 75.58771] },
  // (looped from 9.5 s back from where the music comes back to sound so, 67.9 s on; its ending cut)
  'sunlit-battle': { loop: [11.959229, 79.839864] },
  'the-inns-best-dance': { loop: [3.215442, 166.527188], gain: 0.65 },
  // (nothing in it comes back: looped whole, from its last downbeat before its fade to its first)
  'crypt-motif': { loop: [2.711882, 106.693741] },
  // (The Shaft of Light: its harmony comes back 57.5 s on from 52 s; the piece's end cut)
  'cave-shaft-of-light': { loop: [54.504, 112.0169] },
  // (Iron Crown Siege: the opening plays once, then 96 beats loop. Keep six decimals to align the samples.)
  'cave-iron-crown-siege': { loop: [58.314195, 94.313832] },
  // (The First Light Below: the ruins' waking, a cutscene cut to it, played once: game/ruinsWake.ts)
  'ruins-awakening': { loop: [39.8535, 39.8535], once: true },
  // (Awakening of the Stone: the stone chamber's waking, a cutscene cut to it, played once)
  'gift-from-above': { loop: [9.04, 9.04], once: true },
  'chamber-awakening': { loop: [55.4935, 55.4935], once: true },
  // (Glass-Bedded Ruins, Kenneth's own (round 24): the ruins open, while he waits by them, its 2.9 s of silence cut;
  // its steady middle looped (`make --from 9.1 --to 23.6`, the seam 47 dB under it), and played 5.2 dB under its own
  // level, some 6.7 under the village's tunes as `levels` reads them, a quiet bed by the ruins)
  'ruins-waiting': { loop: [11.4629, 21.8393], gain: 0.55 },
};

/** The Trials' tracks (game/caveMusic.ts): the stone chamber's, and the Guardian's Deep's through its fight. Their files
 *  are named `cave-` so the worker leaves them out of the install and keeps each once fetched (scripts/pwa.ts). */
export const CAVE = { chamber: 'cave-shaft-of-light', deep: 'cave-iron-crown-siege' } satisfies Record<string, TrackId>;
/** The cutscenes' tracks (round 20, 21): the ruins' waking and the chamber's. Named `ruins-` and `chamber-` so the
 *  worker leaves them out of the install and keeps each once fetched, as the cave's (scripts/pwa.ts). */
export const WAKE_MUSIC = { ruins: 'ruins-awakening', chamber: 'chamber-awakening' } satisfies Record<string, TrackId>;
/** The ruins' waiting music (round 24): by the open ruins in the village, from the end of their waking till he goes
 *  down (game/ruinsWake.ts). Named `ruins-`, so fetched as needed and kept, as the cutscenes' are. */
export const RUINS_WAIT: TrackId = 'ruins-waiting';

/** A track's chunks, as `npm run music -- make` lays them out (`src/audio/music/<id>/chunks.json`, the chunks beside
 *  it): Opus in WebM at `rate`, each holding its span of the track and `pad` frames of the music either side, which
 *  the player crossfades `fade` frames of at each join, centred on it. */
export interface ChunkManifest {
  rate: number;
  pad: number;
  fade: number;
  /** the loop's first frame and the frame past its last, each a join (`TRACKS`' loop, lined up to the sample) */
  loop: [number, number];
  /** each chunk's span [from, to) in the track's frames, in playing order: the intro's, then the loop's */
  chunks: [number, number][];
}

/** how the music fades where it plays (s): in from silence, and out to it */
export interface Fade {
  in: number;
  out: number;
}

export const FADES = {
  /** a lobby's, faded in as the lobby is entered and as a wave is won, and out as a wave's fight starts */
  lobby: { in: 3, out: 1.2 },
  /** a run's, in as a wave's fight starts and out once it's won (on where it was left at the next wave's) */
  battle: { in: 1, out: 2.5 },
} satisfies Record<string, Fade>;
