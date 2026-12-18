// Music: each biome's tracks (data/music.ts, `BiomeDef.music`), one in its lobby and between its runs' waves, and one
// through each wave's fight. Every track is streamed in chunks as it plays (`musicStream.ts`: a player downloads what
// he hears and a little ahead), or, where the browser can't decode Opus (Safari before 17.4), fetched whole as an MP3
// and looped (`WholeTrack`): the MP3s are fetched there alone. Each is faded by a gain node of its own (iOS ignores an
// audio element's volume), through the sound effects' WebAudio context, so it starts with the first user gesture that
// resumes it. Two cross as the music changes: the one going fades out as the next fades in where it was left (a run's
// battle track on from wave to wave), from its top once it was let go (a new run's first wave, a biome switched to).
import { audioContext } from './audio';
import { DOOR, TRACKS, type Fade, type TrackId } from '../data/music';
import { Track, WholeTrack, type TrackShown } from './musicTrack';
import { StreamedTrack, chunksOf } from './musicStream';
import candlelitHomestead from '../audio/music/candlelit-homestead.mp3?url';
import candlelitLibrary from '../audio/music/candlelit-library.mp3?url';
import quietBeginnings from '../audio/music/quiet-beginnings.mp3?url';
import shadowedDusk from '../audio/music/shadowed-dusk.mp3?url';
import sunlitBattle from '../audio/music/sunlit-battle.mp3?url';
import cryptMotif from '../audio/music/crypt-motif.mp3?url';
import merchantsCozySatchel from '../audio/music/merchants-cozy-satchel.mp3?url';
import theInnsBestDance from '../audio/music/the-inns-best-dance.mp3?url';
import caveShaft from '../audio/music/cave-shaft-of-light.mp3?url';
import caveSiege from '../audio/music/cave-iron-crown-siege.mp3?url';
import ruinsAwakening from '../audio/music/ruins-awakening.mp3?url';
import giftFromAbove from '../audio/music/gift-from-above.mp3?url';
import chamberAwakening from '../audio/music/chamber-awakening.mp3?url';
import ruinsWaiting from '../audio/music/ruins-waiting.mp3?url';

export type { TrackShown, Piece } from './musicTrack';

export { MUSIC_LEVEL } from './musicTrack';

/** each track whole, for a browser that can't decode its chunks */
export const WHOLE_TRACKS: Record<TrackId, string> = {
  'candlelit-homestead': candlelitHomestead,
  'candlelit-library': candlelitLibrary,
  'quiet-beginnings': quietBeginnings, 'shadowed-dusk': shadowedDusk, 'sunlit-battle': sunlitBattle,
  'gift-from-above': giftFromAbove,
  'crypt-motif': cryptMotif, 'cave-shaft-of-light': caveShaft, 'cave-iron-crown-siege': caveSiege,
  'ruins-awakening': ruinsAwakening, 'chamber-awakening': chamberAwakening, 'ruins-waiting': ruinsWaiting,
  'merchants-cozy-satchel': merchantsCozySatchel,
  'the-inns-best-dance': theInnsBestDance,
};
const IDS = Object.keys(TRACKS) as TrackId[];

/** What the music should be now: the track that plays (none: silence), how it fades in and out where it plays,
 *  and the tracks to keep ready (a run's battle track from its start, so its first wave doesn't wait for it).
 *  `alone`: a house's own music, never heard with another (`DOOR`). */
export interface MusicWanted {
  track: TrackId | null;
  fade: Fade;
  ready: TrackId[];
  alone?: true;
}

const tracks = new Map<TrackId, Track>();
/** whether the browser decodes the chunks (until one of them won't) */
let streamed = true;
/** whether the context was asked to start before a gesture */
let asked = false;
/** the tracks last wanted alone (a house's own), until each is silent: while one is heard, the music goes through
 *  the door one track at a time */
const alone = new Set<TrackId>();

/** `id`'s track: streamed where the browser decodes its chunks, else whole. */
function trackOf(id: TrackId): Track {
  let track = tracks.get(id);
  if (!track) {
    const chunks = streamed ? chunksOf(id) : null;
    track = chunks ? new StreamedTrack(id, chunks, undecodable) : new WholeTrack(id, WHOLE_TRACKS[id]);
    tracks.set(id, track);
  }
  return track;
}

/** A chunk this browser can't decode: every track played whole from now on. */
function undecodable(): void {
  if (!streamed) return;
  streamed = false;
  const ctx = audioContext();
  for (const track of tracks.values()) if (ctx) track.dispose(ctx);
  tracks.clear();
}

/** A short score on the music bus can take the foreground without unloading the village track. */
let scoring = false;
export function foregroundScore(on: boolean): void { scoring = on; }

/** The music made to follow `wanted`, called every frame. */
export function updateMusic(dt: number, wanted: MusicWanted): void {
  const ctx = audioContext();
  if (!ctx) return;
  // (asked for and asked to start as it's wanted: a browser lets sound start before the page's first click or key
  // only where it allows autoplay, as Chrome does on a site visited often or an installed app; elsewhere it starts
  // with that first gesture, its start already decoded)
  for (const id of wanted.ready) trackOf(id).load(ctx);
  const incoming = wanted.track && trackOf(wanted.track);
  if (incoming) incoming.load(ctx);
  if (ctx.state !== 'running') {
    if (wanted.track && !asked) void ctx.resume().catch(() => undefined);
    asked = true;
    return;
  }
  if (wanted.alone && wanted.track) alone.add(wanted.track);
  // (a house's track let go once it's silent and the one coming back is up: that one comes in at the door's pace)
  const levelOf = (id: TrackId | null): number => (id ? tracks.get(id)?.level ?? 0 : 1);
  for (const id of alone) {
    if (id !== wanted.track && levelOf(id) === 0 && levelOf(wanted.track) >= 1) alone.delete(id);
  }
  const door = alone.size > 0;
  // Leave the outgoing music running until the other side of the door can actually play.
  // A decode from an earlier visit can still finish while we wait. Release it if it's no longer wanted.
  const waiting = door && incoming && !incoming.decoded && !incoming.playing;
  // (through a door the track wanted waits for every other to fall silent: a pause, never an overlap)
  const clear = !door || IDS.every((id) => id === wanted.track || (tracks.get(id)?.level ?? 0) === 0);
  for (const id of IDS) {
    const track = trackOf(id);
    const heard = !scoring && id === wanted.track && clear;
    if (!waiting) track.step(ctx, dt, heard, wanted.fade, door ? DOOR : undefined);
    if (id !== wanted.track && !wanted.ready.includes(id)) track.release(ctx);
  }
}

/** A track cued from its top (a cutscene's: `TrackDef.once`), heard at once as it's next wanted. */
export function cueMusic(id: TrackId): void {
  const ctx = audioContext();
  if (!ctx) return;
  const track = trackOf(id);
  track.leftAt(ctx, 0);
  track.level = track.decoded ? 1 : 0;
}

/** Whether a track is decoded and the music can be heard (a cutscene starts with its track only then). */
export function musicReady(id: TrackId): boolean {
  const ctx = audioContext();
  return !!ctx && ctx.state === 'running' && trackOf(id).decoded;
}

/** Where a track plays now on the music's clock (s), or null while it isn't playing: a cutscene cut to it follows
 *  it, so its shots fall on the music's beats whatever the frames do. */
export function musicClock(id: TrackId): number | null {
  const ctx = audioContext();
  return ctx && trackOf(id).playing ? trackOf(id).position(ctx) : null;
}

/** What each track does now (for the lab's `music`). */
export function musicShown(): TrackShown[] {
  const ctx = audioContext();
  return IDS.map((id) => trackOf(id).shown(ctx));
}

/** Whether the tracks are streamed in chunks here (for the lab's `music`). */
export function musicStreamed(): boolean {
  return streamed;
}

// music left playing in a background tab stays quiet (the frames stop there, and with them the fades); it plays on
// from where it was when the tab comes back
document.addEventListener('visibilitychange', () => {
  const ctx = audioContext();
  if (!ctx || !document.hidden) return;
  for (const track of tracks.values()) track.stop(ctx);
});
