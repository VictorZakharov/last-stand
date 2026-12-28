// The hand comes to the lip twice. Let the animation ask for each
// breath separately so a conversation can interrupt the call.
import { audioContext, glide, guard, playClip, swellAt, voice, volumeSettings } from '../audio';
import { DOVE_CLIPS } from './dove';

export type BirdCue = 'first' | 'second' | 'cry' | 'launch' | 'land' | 'raven';
type Position = { x: number; y: number; z: number };

/** Listen at head height. The whistle carries across the yard, but not
 * through the keep. Wing noise is only audible at close quarters. */
export function birdLevel(cue: BirdCue, from: Position, hero: Position): number {
  const far = cue === 'cry' ? 24 : cue === 'first' || cue === 'second' ? 18 : 10;
  const distance = Math.hypot(from.x - hero.x, from.y - hero.y - 1.55, from.z - hero.z);
  const share = Math.max(0, Math.min(1, (far - distance) / (far - 2)));
  return share * share;
}

function breath(second: boolean, level: number): void {
  const v = voice(0, 0.095);
  const first = second ? 1960 : 1570, crest = second ? 2140 : 2010, end = second ? 1380 : 1880;
  const air = glide(v, 'bandpass', 9, [[0, first], [0.065, crest], [0.211, end]]);
  v.loop(air);
  air.connect(swellAt(v, 0, 0.038, 0.086 * level, 0.23));
  const body = v.c.createGain();
  body.connect(v.out);
  body.gain.setValueAtTime(0, v.t);
  body.gain.linearRampToValueAtTime(0.032 * level, v.t + 0.033);
  body.gain.linearRampToValueAtTime(0.023 * level, v.t + 0.133);
  body.gain.linearRampToValueAtTime(0, v.t + 0.211);
  const lip = v.osc('sine', first, body);
  lip.frequency.setValueAtTime(first, v.t);
  lip.frequency.linearRampToValueAtTime(crest, v.t + 0.065);
  lip.frequency.linearRampToValueAtTime(crest * 0.99, v.t + 0.117);
  lip.frequency.linearRampToValueAtTime(end, v.t + 0.211);
  v.lfo(11, 11, lip.frequency);
  v.start();
  v.stopAt(v.t + 0.28);
}

function cry(level: number): void {
  const v = voice(0, 0.14);
  const throat = glide(v, 'bandpass', 3, [[0, 2350], [0.07, 3490], [0.34, 1430]]);
  const rasp = swellAt(v, 0, 0.041, 0.094 * level, 0.46);
  v.loop(throat);
  throat.connect(rasp);
  const bill = v.osc('triangle', 1860, swellAt(v, 0.014, 0.063, 0.061 * level, 0.56));
  bill.frequency.setValueAtTime(1860, v.t);
  bill.frequency.linearRampToValueAtTime(2560, v.t + 0.065);
  bill.frequency.exponentialRampToValueAtTime(1020, v.t + 0.31);
  v.lfo(39, 103, bill.frequency);
  v.start();
  v.stopAt(v.t + 0.63);
}

/** Reuse the pavilion wings. A pair of muted air strokes covers the
 * first flight if decoding is late or the game is offline. */
function wings(cue: 'launch' | 'land' | 'raven', level: number): void {
  const buffer = DOVE_CLIPS.flutter.buffer;
  if (buffer) {
    playClip(buffer, { gain: 0.19 * level, wet: 0.046, rate: cue === 'raven' ? 0.82 : 0.93, combat: true });
    return;
  }
  const v = voice(0, 0.046);
  const wing = glide(v, 'bandpass', 1.2, [[0, 480], [0.16, 1540], [0.46, 550]]);
  v.loop(wing);
  wing.connect(swellAt(v, 0, 0.052, level * 0.135, 0.27));
  wing.connect(swellAt(v, 0.19, 0.25, level * 0.096, 0.31));
  v.start();
  v.stopAt(v.t + 0.57);
}

/** Called on pose transitions only. Keep one voice per cue under the
 * effects budget and let the shared mixer handle both volume sliders. */
export const playBird = guard((cue: BirdCue, level: number): void => {
  if (level <= 0.002) return;
  if (cue === 'first' || cue === 'second') breath(cue === 'second', level);
  else if (cue === 'cry') cry(level);
  else wings(cue, level);
}, 'detail');

/** Don't queue effects on a suspended context for the next user gesture. */
export function hearBird(cue: BirdCue, from: Position, hero: Position): void {
  const level = birdLevel(cue, from, hero);
  if (level <= 0.002 || audioContext()?.state !== 'running') return;
  const { master, effects } = volumeSettings();
  if (!master || !effects) return;
  if (!DOVE_CLIPS.flutter.buffer) void DOVE_CLIPS.flutter.want();
  playBird(cue, level);
}
