// The rain on the road and on the far side of a roof. All layers play through
// the game's effects and pause fades. Nothing needs a render frame to stop it.
import { audioContext, blowAt, drive, glide, guard, voice } from '../audio';

type Observer = (name: string, play: () => void) => void;
function weatherClock(on?: Observer) {
  return { on, elapsed: 0, next: 0, thunderAt: 0, quietUntil: 0 };
}
let clock = weatherClock();

/** The lab's film clock can run far slower than the speakers. Record the same
 * requests on its timeline without touching the live game's sounds or timers. */
export function observeStormSound(on: Observer): () => void {
  const previous = clock;
  clock = weatherClock(on);
  return () => { clock = previous; };
}

function emit(name: string, play: () => void) {
  if (clock.on) clock.on(name, play);
  else play();
}

const STEP = 0.75, FADE = 0.48;
const shower = guard((rain: number, gust: number, inside: boolean) => {
  const v = voice(0, inside ? 0.12 : 0.035);
  // Crossfade short independent beds of noise with approximately equal power.
  // A missed request under combat load leaves a tail, never a stuck loop.
  const gain = v.out.gain;
  gain.setValueAtTime(0, v.t);
  gain.linearRampToValueAtTime(0.707, v.t + FADE / 2);
  gain.linearRampToValueAtTime(1, v.t + FADE);
  gain.setValueAtTime(1, v.t + STEP);
  gain.linearRampToValueAtTime(0.707, v.t + STEP + FADE / 2);
  gain.linearRampToValueAtTime(0, v.t + STEP + FADE);
  const force = Math.abs(gust), weight = Math.sqrt(rain);
  const roof = inside ? 0.43 : 1;
  for (const side of [-1, 1]) {
    // Broad foliage hiss in the open. Under cover the low patter of rain
    // on boards carries farther than the fine spray.
    const out = v.lane(roof * (1 + side * gust * 0.19), side * 0.62);
    const mist = v.c.createGain(), spray = v.c.createGain();
    mist.gain.value = 0.042 * rain;
    spray.gain.value = (inside ? 0.25 : 0.115) * weight;
    const hz = (inside ? 490 : 1840) * (0.9 + 0.22 * Math.random());
    const wash = v.sweep('bandpass', hz, hz * (1 + force * 0.28), STEP + FADE, 0.68);
    v.loop(wash);
    wash.connect(mist).connect(out);
    const taps = v.sweep('bandpass', inside ? 890 : 2960, inside ? 670 : 2350, STEP + FADE, 1.25);
    v.crackle(taps, 0.29 + 0.53 * rain + 0.09 * Math.random());
    taps.connect(spray).connect(out);
  }
  // The canopy bends into a gust before the lowest rush subsides.
  const leaves = glide(v, 'bandpass', 0.8, [[0, 260], [0.45, 330 + force * 330], [STEP + FADE, 265]]);
  v.loop(leaves);
  leaves.connect(v.lane((0.024 + 0.082 * force) * weight * roof, gust * 0.54));
  v.start();
  v.stopAt(v.t + STEP + FADE + 0.02);
}, 'detail');

const roll = guard((inside: boolean, pan: number) => {
  const v = voice(0, 0.23);
  // The near ridge answers first. A broader reflection rolls back from
  // the opposite hillside. Keep the low mids audible on small speakers.
  for (const side of [1, -1]) {
    const lag = side > 0 ? 0 : 0.24 + Math.random() * 0.17;
    const lane = v.lane((inside ? 0.54 : 1) * (side > 0 ? 1 : 0.73), side * pan);
    const bank = glide(v, 'lowpass', 0.75, [
      [0, inside ? 470 : 970], [lag + 0.21, 345], [lag + 0.49, 430], [lag + 1.24, 255], [3.16, 123],
    ]);
    v.loop(bank);
    const body = bank.connect(drive(3.7));
    body.connect(blowAt(v, lag, 0.23, 1.14, lane, side > 0 ? 0.024 : 0.072));
    body.connect(blowAt(v, lag + 0.31, 0.147, 1.68, lane, 0.084));
    body.connect(blowAt(v, lag + 0.86 + Math.random() * 0.2, 0.096, 2.17, lane, 0.18));
  }
  v.start();
  v.stopAt(v.t + 3.94);
});

/** Called by the weather tick. The sound of a flash travels on the game clock,
 * so taking shelter before the thunder arrives muffles it, too. */
export function updateStormSound(dt: number, rain: number, gust: number, thunder: boolean, inside: boolean,
  playRain = true): void {
  if (dt <= 0) return;
  if (rain <= 0) {
    clock.thunderAt = 0;
    clock.quietUntil = 0;
    return;
  }
  const c = audioContext();
  if (!clock.on && c?.state !== 'running') return;
  clock.elapsed += dt;
  const now = clock.on ? clock.elapsed : c!.currentTime;
  if (thunder && clock.elapsed >= clock.quietUntil) {
    clock.thunderAt = clock.elapsed + 1.98 - 1.26 * Math.abs(gust);
    clock.quietUntil = clock.thunderAt + 1.35;
  }
  if (clock.thunderAt && clock.elapsed >= clock.thunderAt) {
    clock.thunderAt = 0;
    emit('thunder', () => roll(inside, gust * 0.65));
  }
  if (playRain && now >= clock.next) {
    clock.next = now + STEP;
    emit('rain', () => shower(rain, gust, inside));
  }
}
