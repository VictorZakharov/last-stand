// The mage's Hollow Star. The supplied sound spans the pull and collapse. Keep a synthesized
// fallback for casts made before decoding completes or when the audio file is unavailable.
import { cutSample, playSample, readySample, sample } from '../samples';
import { crack, drive, glide, guard, rumble, swellAt, throttle, voice, whump } from '../audio';

/** Four seconds, peak -5.9 dBFS before gain. Through the effects bus, like the cave sounds. */
export const STAR_SOUND = sample('hollow-star', 0.78);

/** The star thrown: a short rush of air rising after it as it flies, `flight` s. */
function hurl(flight: number): void {
  const v = voice(0, 0.3);
  const air = glide(v, 'bandpass', 1.4, [[0, 600], [flight, 2600]]);
  v.loop(air); air.connect(v.flange(swellAt(v, 0, flight * 0.8, 0.12, 0.25), 2, 1.5, 4, 0.5));
  v.start(); v.stopAt(v.t + flight + 0.4);
}

/** The hole tearing open: a heavy blow of air, the ground answering, and the air of the place drawn in after it, a
 *  band of noise falling from bright to dark as it rushes past both ears. */
function open(): void {
  const v = voice(0, 0.55);
  whump(v, 0, 0.5, 0.45);
  rumble(v, 0.02, 0.32, 1.1);
  crack(v, 0, 0.1, v.out, 1800);
  for (const [pan, rate] of [[-0.55, 2.4], [0.55, 3.1]]) {
    const rush = glide(v, 'bandpass', 1.1, [[0, 5200], [0.9, 380]]);
    v.loop(rush); rush.connect(v.flange(swellAt(v, 0.02, 0.25, 0.2, 0.9, v.lane(1, pan)), 3, 2.5, rate, 0.6));
  }
  v.start(); v.stopAt(v.t + 1.6);
}

/** The hole held open `dur` s: the deep pressure of it (dark noise driven, a slow throb in its weight as the disk
 *  turns), and wind whirling in round it across both ears, its band sinking as it goes on. Faded as it ends;
 *  returns a stop() for one cut short. */
function hold(dur: number): () => void {
  const v = voice(0.35, 0.35);
  const { c, t } = v;
  const deep = c.createBiquadFilter(); deep.type = 'lowpass'; deep.frequency.value = 260; deep.Q.value = 0.7;
  const floor = c.createBiquadFilter(); floor.type = 'highpass'; floor.frequency.value = 80; floor.Q.value = 0.5;
  const weight = v.lane(0.22, 0);
  v.lfo(1.3, 0.06, weight.gain);
  v.loop(deep); deep.connect(drive(3)).connect(floor).connect(weight);
  const turn = c.createStereoPanner(); turn.connect(v.out);
  v.lfo(1.1, 0.8, turn.pan);
  const wind = c.createBiquadFilter(); wind.type = 'bandpass'; wind.Q.value = 1.6;
  wind.frequency.setValueAtTime(1400, t); wind.frequency.exponentialRampToValueAtTime(520, t + Math.max(0.5, dur));
  v.lfo(1.1, 220, wind.frequency);
  v.loop(wind); wind.connect(v.flange(v.lane(0.2, 0, turn), 4, 3, 0.6, 0.6));
  const endAt = t + Math.max(0.6, dur);
  v.out.gain.setValueAtTime(1, Math.max(t + 0.4, endAt - 0.5)); v.out.gain.exponentialRampToValueAtTime(0.0001, endAt);
  v.start(); v.stopAt(endAt + 0.05);
  let done = false;
  return () => { if (!done && c.currentTime < endAt) v.end(0.3); done = true; };
}

/** A foe drawn in: its own short rush of air, falling as it goes. */
function swallow(): void {
  const v = voice(0, 0.3);
  const fall = glide(v, 'bandpass', 1.8, [[0, 2400], [0.45, 260]]);
  v.loop(fall); fall.connect(swellAt(v, 0, 0.12, 0.09, 0.4, v.lane(1, Math.random() * 1.2 - 0.6)));
  v.start(); v.stopAt(v.t + 0.7);
}

/** The collapse: the air sucked in one last time, swelling, and cut off by a heavy blow and a crack. */
function collapse(): void {
  const v = voice(0, 0.6);
  const draw = glide(v, 'bandpass', 1, [[0, 300], [0.32, 3200]]);
  v.loop(draw); draw.connect(swellAt(v, 0, 0.3, 0.22, 0.03));
  whump(v, 0.32, 0.6, 0.55);
  rumble(v, 0.33, 0.3, 1.2);
  crack(v, 0.32, 0.16, v.out, 2200);
  v.start(); v.stopAt(v.t + 1.8);
}

/** a Hollow Star thrown, opened, held, its catches and its collapse */
export const hollowStarSounds = {
  hurl: guard((flight: number) => hurl(flight)),
  ready: () => readySample(STAR_SOUND),
  begin: guard((duration: number) => {
    const playing = playSample(STAR_SOUND, 0);
    if (playing) return { collapse: () => {}, dispose: () => cutSample(playing) };
    open();
    const hush = hold(duration);
    return { collapse: () => { hush(); collapse(); }, dispose: hush };
  }, 'cue'),
  swallow: guard(() => { if (throttle('hollowStarSwallow', 110)) return; swallow(); }),
};
