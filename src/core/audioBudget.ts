// Live effects share an audio-thread budget. Each source also drives its filters, envelopes and modulation.
const SOURCE_LIMIT = { detail: 48, effect: 80, cue: 112 };

export type SoundPriority = keyof typeof SOURCE_LIMIT;

interface Playing {
  sources: number;
  until: number;
}

export class AudioBudget {
  private readonly playing: Playing[] = [];
  private sources = 0;
  private checkedAt = -1;

  /** Count scheduled voices, including their releases, even if a slow frame delayed an ended event. */
  allows(now: number, priority: SoundPriority): boolean {
    if (now !== this.checkedAt) {
      this.checkedAt = now;
      let kept = 0;
      for (const voice of this.playing) {
        if (voice.until <= now) this.sources -= voice.sources;
        else this.playing[kept++] = voice;
      }
      this.playing.length = kept;
    }
    return this.sources < SOURCE_LIMIT[priority];
  }

  /** How many voices are held with no end set (a channel's hum, a charge's gathering), for a harness. */
  held(): number {
    return this.playing.filter((voice) => voice.until === Infinity).length;
  }

  /** Admit complete effects. One layered effect can take the mix past its admission threshold. */
  add(sources: number, until: number): Playing {
    const voice = { sources, until };
    this.playing.push(voice);
    this.sources += sources;
    return voice;
  }
}
