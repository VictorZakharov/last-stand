// The game clock advances even when --approach skips the first part of the journey.
// Keep only sounds beside a captured frame, grouped for one WebAudio suspension per frame.
const FPS = 30, RATE = 48000;
type Cue = { at: number; name: string; play: () => void };

/** Collect only effects that fall inside the portions of the journey being filmed. */
export class WagonCues {
  private readonly pending: Cue[] = [];
  readonly shots = new Map<number, Cue[]>();

  hear(at: number, name: string, play: () => void) {
    this.pending.push({ at, name, play });
  }

  frame(at: number, frame: number) {
    if (!this.pending.length) return;
    // Completion is announced on the update between the last travel frame and the first reward frame.
    const current = this.pending.filter(cue => at - cue.at <= 2000 / FPS + 0.01);
    if (current.length) this.shots.set(frame, current);
    this.pending.length = 0;
  }
}

/** Replay captured road effects at film speed and send a stereo track to the encoder. */
export async function wagonTrack(storm = false, rate = FPS) {
  const observe = storm ? (await import('../../../src/core/sounds/storm')).observeStormSound :
    (await import('../../../src/core/sounds/highroad')).observeHighroad;
  const cues = new WagonCues();
  const stop = observe((name, play) => cues.hear(performance.now(), name, play));
  return {
    stop,
    frame(frame: number) { cues.frame(performance.now(), frame); },
    async finish(frames: number) {
      stop();
      if (!cues.shots.size) return;
      const { playInto } = await import('../../../src/core/audio');
      const { base64Of } = await import('./sound');
      const { peakOf, wavBytes } = await import('./soundMeasure');
      const ctx = new OfflineAudioContext(2, frames * RATE / rate, RATE);
      const restore = playInto(ctx);
      try {
        const counts: Record<string, number> = {};
        const plays = [...cues.shots].map(async ([frame, sounds]) => {
          await ctx.suspend(frame / rate);
          try {
            for (const cue of sounds) {
              cue.play();
              counts[cue.name] = (counts[cue.name] ?? 0) + 1;
            }
          } finally {
            await ctx.resume();
          }
        });
        const [audio] = await Promise.all([ctx.startRendering(), ...plays]);
        const channels = [audio.getChannelData(0), audio.getChannelData(1)];
        const { peak, broken } = peakOf(channels);
        if (broken || peak < 0.00001) throw Error('Wagon effects produced no usable audio');
        type Receiver = (wav: string, cues: object) => Promise<void>;
        const send = (window as Window & { __wagonEffects?: Receiver }).__wagonEffects;
        if (!send) throw Error('No wagon effects receiver');
        await send(base64Of(wavBytes(channels, RATE)), counts);
      } finally {
        restore();
      }
    },
  };
}
