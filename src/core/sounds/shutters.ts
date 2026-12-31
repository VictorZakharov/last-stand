// The Hall's attic's sounds (game/atticShutters.ts, game/ladderClimb.ts), of core/audio.ts's voices, noise alone and
// soft: old shutters scraped off their frame and knocked back against the boards, and a rung taking a boot.
import { glide, grit, guard, swellAt, throttle, voice } from '../audio';

/** Forty years' dust scraped along the frame, then each leaf's knock on the gable. */
function shutters(): void {
  const v = voice(0, 0.3);
  const scrape = glide(v, 'bandpass', 1.4, [[0, 420], [0.5, 760], [1.3, 520]]);
  v.loop(scrape); scrape.connect(swellAt(v, 0, 0.3, 0.09, 1.0));
  grit(v, 26, 0.05, 1.2, 900, 3200, 0.05);
  for (const [at, strength] of [[1.36, 0.16], [1.47, 0.12]]) {
    const knock = glide(v, 'lowpass', 0.8, [[0, 700], [at, 700], [at + 0.12, 180]]);
    v.loop(knock); knock.connect(swellAt(v, at, 0.008, strength, 0.14));
  }
  v.start(); v.stopAt(v.t + 1.9);
}

/** A boot on a rung: a dull wooden knock and the rail's short creak after it. */
function rung(): void {
  const v = voice(0.03, 0.12);
  const knock = glide(v, 'lowpass', 0.9, [[0, 620], [0.09, 210]]);
  v.loop(knock); knock.connect(swellAt(v, 0, 0.006, 0.1, 0.09));
  grit(v, 5, 0.05, 0.22, 700, 1700, 0.025);
  v.start(); v.stopAt(v.t + 0.4);
}

/** An old wardrobe that sticks, then goes: its feet dragged over the boards, and its doors' knock as it stops. */
function wardrobe(): void {
  const v = voice(0, 0.25);
  const drag = glide(v, 'bandpass', 1.1, [[0, 150], [0.6, 210], [1.6, 300], [2.7, 190]]);
  v.loop(drag); drag.connect(swellAt(v, 0.5, 0.35, 0.3, 1.9));
  grit(v, 44, 0.5, 2.0, 260, 1100, 0.06);
  const knock = glide(v, 'lowpass', 0.8, [[0, 420], [2.72, 420], [2.86, 120]]);
  v.loop(knock); knock.connect(swellAt(v, 2.72, 0.008, 0.2, 0.18));
  v.start(); v.stopAt(v.t + 3.3);
}

/** A heavy cloth drawn off something, slowly. */
function cloth(): void {
  const v = voice(0, 0.2);
  const rustle = glide(v, 'highpass', 0.6, [[0, 1800], [0.6, 2600], [1.3, 1500]]);
  v.loop(rustle); rustle.connect(swellAt(v, 0.05, 0.4, 0.05, 1.0));
  v.start(); v.stopAt(v.t + 1.7);
}

export const atticSounds = {
  wardrobe: guard(() => { if (throttle('atticWardrobe', 900)) return; wardrobe(); }),
  cloth: guard(() => { if (throttle('atticCloth', 900)) return; cloth(); }),
  shutters: guard(() => { if (throttle('atticShutters', 600)) return; shutters(); }),
  rung: guard(() => { if (throttle('ladderRung', 160)) return; rung(); }),
};
