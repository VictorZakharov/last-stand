// Sounds played from a file (`src/audio/sounds/`: Kenneth's own, round 23), where every other sound is made of voices
// (core/audio.ts). Each is fetched and decoded only once it's wanted soon and let go after, as a cave track is
// (never precached: the worker's `MUSIC`, scripts/pwa.ts), and played through the effects' master, so the Effects
// slider rules it. A sound is placed by a moment in it (`mark`: its climax, its burst) on the moment it must land on:
// started early or part way in, so that moment falls where it's asked whatever was missed of its start.
import { audioContext, effectsOutput } from './audio';
import { audioFiles, decode, type AudioFiles } from '../audio/recording';

const urls = import.meta.glob<string>('../audio/sounds/*.{webm,mp3}',
  { eager: true, query: '?url&no-inline', import: 'default' });

/** A sound from a file: its id, its url, its gain (its peak brought under the music's), and the moment in it that's
 *  placed (s). */
export interface SampleDef extends AudioFiles { id: string; gain: number; mark: number }

export function sample(id: string, gain: number, mark = 0): SampleDef {
  return { id, ...audioFiles(urls, '../audio/sounds/' + id), gain, mark };
}

/** A sound playing: when its mark lands on the context's clock, and whether it was cut. */
export interface SamplePlaying {
  def: SampleDef;
  /** the context's time its mark lands at (s) */
  markAt: number;
  /** the context's time it was asked at (s) */
  askedAt: number;
  cut: boolean;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

/** how long a cut fades (s): short, but not a click */
const CUT_FADE = 0.04;

/** each sound's decoded samples, and those on their way */
const buffers = new Map<string, AudioBuffer>();
const loading = new Set<string>();
/** what plays now (for a cut, and for the lab's `waysound`) */
export const SAMPLES_PLAYING: SamplePlaying[] = [];

/** A sound fetched and decoded, once (the game plays on without it if it fails). */
export function readySample(def: SampleDef): void {
  const ctx = audioContext();
  if (!ctx || buffers.has(def.id) || loading.has(def.id)) return;
  loading.add(def.id);
  void decode(ctx, def)
    .then((buffer) => { buffers.set(def.id, buffer); })
    .catch(() => undefined)
    .finally(() => loading.delete(def.id));
}

/** A sound's decoded samples, or null. */
export const sampleBuffer = (def: SampleDef): AudioBuffer | null => buffers.get(def.id) ?? null;

/** A sound's samples let go (none of it playing). */
export function releaseSample(def: SampleDef): void {
  if (SAMPLES_PLAYING.some((playing) => playing.def === def && !playing.cut)) return;
  buffers.delete(def.id);
}

/** A sound played so its mark lands `markIn` s from now: started that much before its mark, or part way in where its
 *  start is already past. Null where it isn't decoded or there's no sound. */
export function playSample(def: SampleDef, markIn: number): SamplePlaying | null {
  const ctx = audioContext(), out = effectsOutput(), buffer = buffers.get(def.id);
  if (!ctx || !out || !buffer || ctx.state !== 'running') return null;
  const now = ctx.currentTime, start = now + markIn - def.mark;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.value = def.gain;
  source.connect(gain).connect(out);
  if (start >= now) source.start(start);
  else source.start(now, now - start);
  const playing: SamplePlaying = { def, markAt: now + markIn, askedAt: now, cut: false, source, gain };
  SAMPLES_PLAYING.push(playing);
  source.onended = () => {
    gain.disconnect();
    SAMPLES_PLAYING.splice(SAMPLES_PLAYING.indexOf(playing), 1);
  };
  return playing;
}

/** A sound cut: faded out over `CUT_FADE` and stopped. */
export function cutSample(playing: SamplePlaying): void {
  const ctx = audioContext();
  if (!ctx || playing.cut) return;
  playing.cut = true;
  const now = ctx.currentTime;
  playing.gain.gain.cancelScheduledValues(now);
  playing.gain.gain.setValueAtTime(playing.gain.gain.value, now);
  playing.gain.gain.linearRampToValueAtTime(0, now + CUT_FADE);
  playing.source.stop(now + CUT_FADE);
}
